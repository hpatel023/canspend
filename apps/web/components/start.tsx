'use client';
import { FREQUENCIES, type Frequency } from '@charles/budget';
import { QUESTIONS, SENSITIVE_TOPICS, TOPICS, type TopicId, ageOn, isSensitive } from '@charles/eligibility';
import { INCOME_KINDS, type Province } from '@charles/tax-engine';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { adultNames, kidName, newId, replace, without } from '../lib/people.ts';
import { type Kid, type Person, type Saved, isCouple, newPerson } from '../lib/saved.ts';
import { useStore } from './store.tsx';
import { Ask, Check, DateField, MoneyField, Radios, Select, TextField } from './ui.tsx';

const CORE = QUESTIONS.filter((q) => q.topic === 'core' && q.input.startsWith('person.'));
const CORE_CHILD = QUESTIONS.filter((q) => q.topic === 'core' && q.input.startsWith('child.'));
const TOPIC_IDS = (Object.keys(TOPICS) as TopicId[]).filter((id) => id !== 'core');
/** Common benefits, with the question that also records each one. */
const RECEIVES: { id: string; answer?: string; from: number; to: number; kids?: boolean }[] = [
  { id: 'canada-child-benefit', from: 18, to: 200, kids: true },
  { id: 'canada-groceries-essentials-benefit', from: 18, to: 200 },
  { id: 'old-age-security-pension', answer: 'person.receivesOldAgeSecurity', from: 65, to: 200 },
  { id: 'guaranteed-income-supplement', answer: 'person.receivesGuaranteedIncomeSupplement', from: 65, to: 200 },
  { id: 'cpp-retirement-pension', answer: 'person.receivesCppRetirementPension', from: 60, to: 200 },
  { id: 'ei-regular-benefits', from: 18, to: 200 },
];
const RELATIONSHIPS = ['single', 'couple', 'separated', 'divorced', 'widowed'] as const;
const CUSTODY = ['full', 'shared', 'less'] as const;

export function Start() {
  const { t, locale, saved, sample, leaveSample, update, loaded, today, facts } = useStore();
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [problem, setProblem] = useState<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const o = t.onboarding;

  const couple = isCouple(saved);
  const count = couple ? 2 : 1;
  const people = Array.from({ length: count }, (_, i) => saved.people[i] ?? newPerson());
  const names = adultNames({ ...saved, people }, t);
  // Home, people, then income and quick questions for each adult.
  const steps = 2 + count * 2;
  const adult = Math.floor((step - 2) / 2);
  const person = people[adult];

  useEffect(() => {
    if (step > 0) heading.current?.focus();
  }, [step]);

  // These questions are for the visitor's own plan, so a sample closes first.
  useEffect(() => {
    if (sample) leaveSample();
  }, [sample, leaveSample]);

  if (!loaded || sample) return <p role="status" className="wait">{t.common.loading}</p>;

  const set = (change: Partial<Saved>): void => { update((s) => ({ ...s, ...change })); };
  // Keeps both people's answers, so choosing "single" by mistake deletes nothing.
  const everyone = (s: Saved): Person[] => Array.from({ length: Math.max(count, s.people.length) }, (_, i) => s.people[i] ?? newPerson());
  const setPerson = (i: number, change: Partial<Person>): void => { update((s) => ({ ...s, people: replace(everyone(s), i, change) })); };
  const setKid = (i: number, change: Partial<Kid>): void => { set({ kids: replace(saved.kids, i, change) }); };

  /** Topics left unticked do not apply. Sensitive ones stay open until the person agrees to see them. */
  const settle = (p: Person): Person => ({ ...p, topics: Object.fromEntries(TOPIC_IDS.filter((id) => p.sensitive || !SENSITIVE_TOPICS.has(id) || p.topics[id] !== undefined).map((id) => [id, p.topics[id] === true])) });
  const age = person?.birthDate ? ageOn(person.birthDate, today) : 0;
  const receives = RECEIVES.flatMap((r) => {
    const program = facts?.programs.find((x) => x.id === r.id);
    const mine = program?.assessedOn === 'person';
    return !program || age < r.from || age > r.to || (r.kids && saved.kids.length === 0) || (!mine && adult > 0) ? [] : [{ ...r, key: mine ? `${r.id}:a${String(adult)}` : r.id, name: program.name[locale] }];
  });
  const setReceives = (r: (typeof receives)[number], on: boolean): void => {
    update((s) => ({
      ...s,
      claims: on ? { ...s.claims, [r.key]: 'receiving' } : without(s.claims, r.key),
      people: r.answer === undefined ? s.people : replace(s.people, adult, { answers: { ...s.people[adult]?.answers, [r.answer]: on } }),
    }));
  };

  const badBirth = (date: string): boolean => date === '' || date > today || date < '1900-01-01';
  const next = (): void => {
    let found: string | null = null;
    if (step === 0 && couple && !saved.partnerAgreed) found = o.consentNeeded;
    if (step === 1) {
      if (people.some((p) => badBirth(p.birthDate)) || saved.kids.some((k) => badBirth(k.birthDate))) found = t.common.badDate;
      else if (people.some((p) => ageOn(p.birthDate, today) < 18)) found = t.common.needAdult;
    }
    setProblem(found);
    if (found !== null) return;
    if (step >= 2 && step % 2 === 0) setPerson(adult, { incomeDone: true });
    if (step >= 3 && step % 2 === 1 && person) setPerson(adult, { topics: settle(person).topics });
    if (step + 1 < steps) {
      setStep(step + 1);
      window.scrollTo(0, 0);
      return;
    }
    update((s) => ({
      ...s, ready: true,
      people: everyone(s).map((p, i) => (i === adult ? settle(p) : p)),
    }));
    router.push(`/${locale}/overview`);
  };

  const title = step === 0 ? o.where : step === 1 ? o.who : step % 2 === 0 ? o.income(names[adult] ?? '') : o.quick(names[adult] ?? '');
  const year = Number(today.slice(0, 4));

  const topicBox = (id: TopicId) => person ? <Check key={id} label={TOPICS[id][locale]} checked={person.topics[id] === true} onChange={(on) => { setPerson(adult, { topics: { ...person.topics, [id]: on } }); }} /> : null;

  return (
    <form className="flow" onSubmit={(e) => { e.preventDefault(); next(); }} noValidate>
      <p className="hint">{o.step(step + 1, steps)}</p>
      <progress value={step + 1} max={steps} aria-label={o.step(step + 1, steps)} />
      <h1 ref={heading} tabIndex={-1}>{title}</h1>

      {step === 0 ? (
        <>
          <Select label={t.pay.provinceTitle} value={saved.province} options={Object.entries(t.provinces) as [Province, string][]} onChange={(province) => { set({ province }); }} />
          <Radios legend={o.relationship} hint={o.commonLaw} value={saved.relationship} options={RELATIONSHIPS.map((r) => [r, t.relationships[r]] as const)}
            onChange={(relationship) => { set({ relationship, partnerAgreed: relationship === 'couple' && saved.partnerAgreed, people: relationship === 'couple' && saved.people.length < 2 ? [...saved.people, newPerson()] : saved.people }); }} />
          {saved.relationship === 'single' ? null : <DateField label={`${o.since} (${t.common.optional})`} hint={o.sinceNote} value={saved.relationshipSince} onChange={(relationshipSince) => { set({ relationshipSince }); }} />}
          {couple ? <Check label={o.consent} checked={saved.partnerAgreed} onChange={(partnerAgreed) => { set({ partnerAgreed }); }} /> : null}
        </>
      ) : null}

      {step === 1 ? (
        <>
          <p>{o.whoNote}</p>
          {people.map((p, i) => (
            <fieldset key={i} className="group">
              <legend>{count === 1 ? t.common.you : i === 0 ? t.common.firstPerson : t.common.secondPerson}</legend>
              <TextField label={`${o.nickname} (${t.common.optional})`} value={p.name} max={30} onChange={(name) => { setPerson(i, { name }); }} />
              <DateField label={o.birthDate} hint={o.whyBirth} value={p.birthDate} onChange={(birthDate) => { setPerson(i, { birthDate }); }} />
            </fieldset>
          ))}
          <h2>{o.children}</h2>
          {saved.kids.map((k, i) => (
            <fieldset key={k.id} className="group">
              <legend>{kidName(saved, i, t)}</legend>
              <TextField label={`${o.nickname} (${t.common.optional})`} value={k.name} max={30} onChange={(name) => { setKid(i, { name }); }} />
              <DateField label={o.birthDate} value={k.birthDate} onChange={(birthDate) => { setKid(i, { birthDate }); }} />
              <Select label={o.custody} value={k.custody} options={CUSTODY.map((c) => [c, t.custody[c]] as const)} onChange={(custody) => { setKid(i, { custody }); }} />
              {CORE_CHILD.filter((q) => !isSensitive(q) || saved.people[0]?.sensitive).map((q) => <Ask key={q.input} question={q} value={k.answers[q.input]} onAnswer={(v) => { setKid(i, { answers: { ...k.answers, [q.input]: v } }); }} />)}
              <button type="button" className="quiet" onClick={() => { update((s) => ({ ...s, kids: s.kids.filter((x) => x.id !== k.id) }), t.common.removed(kidName(saved, i, t))); }}>{t.common.remove}</button>
            </fieldset>
          ))}
          <button type="button" className="second" onClick={() => { set({ kids: [...saved.kids, { id: newId(), name: '', birthDate: '', custody: 'full', answers: {} }] }); }}>{o.addChild}</button>
        </>
      ) : null}

      {step >= 2 && step % 2 === 0 && person ? (
        <>
          <p>{o.incomeNote} {o.noIncome}</p>
          {person.pays.map((j, k) => (
            <fieldset key={j.id} className="group">
              <legend>{o.job} {String(k + 1)}</legend>
              <MoneyField label={o.pay} hint={o.hourly} value={j.cents} onChange={(cents) => { setPerson(adult, { pays: replace(person.pays, k, { cents }) }); }} />
              <Select label={t.common.howOften} value={j.every} options={(Object.keys(FREQUENCIES) as Frequency[]).map((f) => [f, t.frequency[f]] as const)} onChange={(every) => { setPerson(adult, { pays: replace(person.pays, k, { every }) }); }} />
              <Select label={o.workProvince} value={j.province} options={Object.entries(t.provinces) as [Province, string][]} onChange={(province) => { setPerson(adult, { pays: replace(person.pays, k, { province }) }); }} />
              <button type="button" className="quiet" onClick={() => { setPerson(adult, { pays: person.pays.filter((x) => x.id !== j.id) }); }}>{t.common.remove}</button>
            </fieldset>
          ))}
          <button type="button" className="second" onClick={() => { setPerson(adult, { pays: [...person.pays, { id: newId(), cents: 0, every: 'biweekly', province: saved.province }] }); }}>{o.addJob}</button>
          <MoneyField key={`self${String(adult)}`} label={o.self} value={person.selfEmploymentCents} onChange={(selfEmploymentCents) => { setPerson(adult, { selfEmploymentCents }); }} />
          <h2>{o.otherIncome}</h2>
          {person.others.map((x, k) => (
            <div key={x.id} className="group">
              <Select label={o.otherIncome} value={x.kind} options={INCOME_KINDS.map((kind) => [kind, t.incomeKinds[kind]] as const)} onChange={(kind) => { setPerson(adult, { others: replace(person.others, k, { kind }) }); }} />
              <MoneyField label={o.perYear} value={x.cents} onChange={(cents) => { setPerson(adult, { others: replace(person.others, k, { cents }) }); }} />
              <button type="button" className="quiet" onClick={() => { setPerson(adult, { others: person.others.filter((y) => y.id !== x.id) }); }}>{t.common.remove}</button>
            </div>
          ))}
          <button type="button" className="second" onClick={() => { setPerson(adult, { others: [...person.others, { id: newId(), kind: 'interest', cents: 0 }] }); }}>{o.addIncome}</button>
          <details>
            <summary>{o.savings} ({t.common.optional})</summary>
            <MoneyField key={`pension${String(adult)}`} label={o.retirementPlan} value={person.retirementPlanCents} onChange={(retirementPlanCents) => { setPerson(adult, { retirementPlanCents }); }} />
            <MoneyField key={`rrsp${String(adult)}`} label={o.rrsp} value={person.rrspCents} onChange={(rrspCents) => { setPerson(adult, { rrspCents }); }} />
            <MoneyField key={`fhsa${String(adult)}`} label={o.fhsa} value={person.fhsaCents} onChange={(fhsaCents) => { setPerson(adult, { fhsaCents }); }} />
          </details>
          <h2>{o.pastNet(year - 1)} <span className="hint">({t.common.optional})</span></h2>
          <p className="hint">{o.pastNote}</p>
          {[year - 1, year - 2].map((y) => (
            <MoneyField key={`${String(adult)}${String(y)}`} label={o.pastNet(y)} value={person.net[String(y)] ?? 0} onChange={(cents) => {
              const rest = without(person.net, String(y));
              setPerson(adult, { net: cents === 0 ? rest : { ...rest, [String(y)]: cents } });
            }} />
          ))}
        </>
      ) : null}

      {step >= 3 && step % 2 === 1 && person ? (
        <>
          {CORE.filter((q) => !isSensitive(q)).map((q) => <Ask key={`${String(adult)}${q.input}`} question={q} value={person.answers[q.input]} onAnswer={(v) => { setPerson(adult, { answers: { ...person.answers, [q.input]: v } }); }} />)}
          <fieldset className="field">
            <legend><h2>{o.applies(names[adult] ?? '')}</h2></legend>
            <span className="hint">{o.appliesNote}</span>
            <div className="choices">
              {TOPIC_IDS.filter((id) => !SENSITIVE_TOPICS.has(id)).map(topicBox)}
            </div>
          </fieldset>
          <h2>{o.sensitiveTitle}</h2>
          <p className="hint">{o.sensitiveNote}</p>
          <Check label={o.sensitiveAgree(names[adult] ?? '')} checked={person.sensitive} onChange={(sensitive) => { setPerson(adult, { sensitive }); }} />
          {person.sensitive ? (
            <div className="group">
              {CORE.filter(isSensitive).map((q) => <Ask key={`${String(adult)}${q.input}`} question={q} value={person.answers[q.input]} onAnswer={(v) => { setPerson(adult, { answers: { ...person.answers, [q.input]: v } }); }} />)}
              <div className="choices">{TOPIC_IDS.filter((id) => SENSITIVE_TOPICS.has(id)).map(topicBox)}</div>
            </div>
          ) : null}
          {receives.length > 0 ? (
            <fieldset className="field">
              <legend><h2>{o.receives}</h2></legend>
              <span className="hint">{o.receivesNote}</span>
              <div className="choices">{receives.map((r) => <Check key={r.key} label={r.name} checked={saved.claims[r.key] === 'receiving'} onChange={(on) => { setReceives(r, on); }} />)}</div>
            </fieldset>
          ) : null}
          <fieldset className="field">
            <legend><h2>{o.unfiled}</h2></legend>
            <span className="hint">{o.unfiledNote}</span>
            <div className="choices">{[year - 2, year - 3, year - 4].map(String).map((y) => <Check key={y} label={y} checked={person.unfiled.includes(y)} onChange={(on) => { setPerson(adult, { unfiled: on ? [...person.unfiled, y].sort() : person.unfiled.filter((x) => x !== y) }); }} />)}</div>
          </fieldset>
        </>
      ) : null}

      {problem === null ? null : <p role="alert" className="error">{problem}</p>}
      <div className="actions">
        {step > 0 ? <button type="button" className="second" onClick={() => { setProblem(null); setStep(step - 1); }}>{t.common.back}</button> : null}
        <button type="submit">{step + 1 === steps ? o.finish : t.common.next}</button>
      </div>
      <p className="hint">{t.notAdvice}</p>
      <p className="hint">{t.never}</p>
    </form>
  );
}
