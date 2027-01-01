'use client';
import { FREQUENCIES, type Frequency } from '@charles/budget';
import { QUESTIONS, TOPICS, type TopicId, ageOn, isSensitive } from '@charles/eligibility';
import { INCOME_KINDS } from '@charles/tax-engine';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { LIFE, type LifeId, PRIVATE_TOPICS, SOURCES, type Screen, type Source, lifeOf, screensFor, sourcesOf } from '../lib/flow.ts';
import { byName, money, percent } from '../lib/format.ts';
import { payCheck, savingsCheck } from '../lib/limits.ts';
import { kidName, newId, replace, without } from '../lib/people.ts';
import { kept, suggested, worthChecking } from '../lib/results.ts';
import { type Kid, type Person, type Saved, isCouple, newPerson } from '../lib/saved.ts';
import { amountText } from './benefits.tsx';
import { Icon } from './icon.tsx';
import { useResults, useStore } from './store.tsx';
import { Ask, Check, DateField, MoneyField, Radios, Select, TextField, Tile } from './ui.tsx';

const BASICS = QUESTIONS.filter((q) => q.topic === 'core' && q.input.startsWith('person.') && !isSensitive(q) && !['person.residency', 'person.filedLatestReturn'].includes(q.input));
const PRIVATE_BASICS = QUESTIONS.filter((q) => q.topic === 'core' && q.input.startsWith('person.') && isSensitive(q));
const RESIDENCY = QUESTIONS.find((q) => q.input === 'person.residency');
const FILED = QUESTIONS.find((q) => q.input === 'person.filedLatestReturn');
/** Facts about Ontario are not asked anywhere else. */
const ONTARIO_ONLY = new Set(['person.hasOntarioHealthCard', 'person.livesInNorthernOntario']);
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
const SOURCE_ICONS = { job: 'work', self: 'bills', other: 'pay', none: 'dash' } as const;

export function Start() {
  const { t, locale, saved, sample, leaveSample, update, loaded, today, facts } = useStore();
  const router = useRouter();
  const [at, setAt] = useState('place0');
  const [problem, setProblem] = useState<string | null>(null);
  // Choices that decide which screens come next. They are read back from the saved answers until someone changes them.
  const [sources, setSources] = useState<Partial<Record<number, Source[]>>>({});
  const [life, setLife] = useState<Partial<Record<number, LifeId[] | 'none'>>>({});
  const [placed, setPlaced] = useState(false);
  const [noKids, setNoKids] = useState(false);
  /** Jobs whose unusually high pay the visitor has confirmed. Not saved. */
  const [surePay, setSurePay] = useState<readonly string[]>([]);
  const heading = useRef<HTMLHeadingElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const moved = useRef(false);
  const o = t.onboarding;
  const f = t.flow;

  useEffect(() => {
    if (moved.current) heading.current?.focus();
  }, [at]);
  // Take someone straight to the field that needs fixing.
  useEffect(() => {
    if (problem !== null) form.current?.querySelector<HTMLElement>('[aria-invalid=true]')?.focus();
  }, [problem]);
  // These questions are for the visitor's own plan, so a sample closes first.
  useEffect(() => {
    if (sample) leaveSample();
  }, [sample, leaveSample]);

  if (!loaded || sample) return <p role="status" className="wait">{t.common.loading}</p>;

  const couple = isCouple(saved);
  const count = couple ? 2 : 1;
  const people = Array.from({ length: count }, (_, i) => saved.people[i] ?? newPerson());
  const ageOf = (p: Person | undefined): number => (p?.birthDate ? ageOn(p.birthDate, today) : 0);
  const receivesFor = (i: number) => RECEIVES.flatMap((r) => {
    const program = facts?.programs.find((x) => x.id === r.id);
    const mine = program?.assessedOn === 'person';
    const age = ageOf(people[i]);
    return !program || age < r.from || age > r.to || (r.kids && saved.kids.length === 0) || (!mine && i > 0) ? [] : [{ ...r, key: mine ? `${r.id}:a${String(i)}` : r.id, name: program.name[locale] }];
  });
  const sourcesFor = (i: number): Source[] => sources[i] ?? sourcesOf(people[i] ?? newPerson());
  const lifeFor = (i: number): LifeId[] => {
    const chosen = life[i];
    if (chosen !== undefined) return chosen === 'none' ? [] : chosen;
    const p = people[i];
    const found = p ? lifeOf(p) : [];
    // The first answers already point to these.
    if (p && Object.keys(p.topics).length === 0) return LIFE.filter((g) => (g.id === 'savings' && ageOf(p) >= 59) || (g.id === 'hard' && (saved.relationship === 'separated' || saved.relationship === 'divorced'))).map((g) => g.id);
    return found;
  };
  const all = people.map((_, i) => i);
  const screens = screensFor(saved, all.map(sourcesFor), all.map(lifeFor), all.map((i) => receivesFor(i).length));
  const index = Math.max(0, screens.findIndex((s) => s.key === at));
  const screen = screens[index] ?? { key: 'place0', id: 'place', chapter: 0, adult: 0 } satisfies Screen;
  const { adult } = screen;
  const person = people[adult] ?? newPerson();
  /** Null for the person typing, who is spoken to as "you". */
  const who = adult === 0 ? null : person.name.trim() || f.yourPartner;
  const year = Number(today.slice(0, 4));

  const set = (change: Partial<Saved>): void => { update((s) => ({ ...s, ...change })); };
  // Keeps both people's answers, so choosing "single" by mistake deletes nothing.
  const everyone = (s: Saved): Person[] => Array.from({ length: Math.max(count, s.people.length) }, (_, i) => s.people[i] ?? newPerson());
  const setPerson = (i: number, change: Partial<Person>): void => { update((s) => ({ ...s, people: replace(everyone(s), i, change) })); };
  const answer = (input: string, value: boolean | number | string | undefined): void => { setPerson(adult, { answers: { ...person.answers, [input]: value } }); };
  const setKid = (i: number, change: Partial<Kid>): void => { set({ kids: replace(saved.kids, i, change) }); };
  const addKid = (): void => { set({ kids: [...saved.kids, { id: newId(), name: '', birthDate: '', custody: 'full', answers: {} }] }); };
  const setReceives = (r: ReturnType<typeof receivesFor>[number], on: boolean): void => {
    update((s) => ({
      ...s,
      claims: on ? { ...s.claims, [r.key]: 'receiving' } : without(s.claims, r.key),
      people: r.answer === undefined ? s.people : replace(s.people, adult, { answers: { ...s.people[adult]?.answers, [r.answer]: on } }),
    }));
  };
  const badBirth = (date: string): boolean => date === '' || date > today || date < '1900-01-01';
  const tooYoung = (p: Person): boolean => !badBirth(p.birthDate) && ageOf(p) < 18;

  /** What is wrong on this screen, or null. */
  const check = (): string | null => {
    switch (screen.id) {
      case 'place': return !placed && !saved.ready ? f.needPlace : people[0]?.answers['person.residency'] === undefined ? f.needChoice : null;
      case 'you': case 'partner': return person.birthDate === '' ? t.common.needBirth : badBirth(person.birthDate) ? t.common.badDate : tooYoung(person) ? t.common.needAdult : null;
      case 'couple': return couple && !saved.partnerAgreed ? o.consentNeeded : null;
      case 'kids': return saved.kids.some((k) => k.birthDate === '') ? t.common.needKidBirth : saved.kids.some((k) => badBirth(k.birthDate)) ? t.common.badDate : null;
      case 'sources': return sourcesFor(adult).length === 0 ? f.needSource : null;
      case 'amounts': return person.pays.some((j) => payCheck(j).unlikely && !surePay.includes(j.id)) ? o.needPayConfirm : null;
      default: return null;
    }
  };
  const go = (to: number): void => {
    moved.current = true;
    setAt(screens[to]?.key ?? 'place0');
    window.scrollTo(0, 0);
  };
  /** Topics that were shown and left unticked do not apply. Anything not shown stays open. */
  const settle = (shown: readonly TopicId[]): Person['topics'] => ({ ...person.topics, ...Object.fromEntries(shown.map((id) => [id, person.topics[id] === true])) });
  const next = (): void => {
    const found = check();
    setProblem(found);
    if (found !== null) return;
    if (screen.id === 'sources') {
      const from = sourcesFor(adult);
      setPerson(adult, {
        incomeDone: from.includes('none') || person.incomeDone,
        pays: !from.includes('job') ? [] : person.pays.length > 0 ? person.pays : [{ id: newId(), cents: 0, every: 'biweekly', province: saved.province }],
        others: !from.includes('other') ? [] : person.others.length > 0 ? person.others : [{ id: newId(), kind: ageOf(person) >= 65 ? 'oas' : 'pension', cents: 0 }],
        ...(from.includes('self') ? {} : { selfEmploymentCents: 0 }),
      });
      setSources({ ...sources, [adult]: from });
    }
    if (screen.id === 'amounts') setPerson(adult, { incomeDone: true });
    if (screens[index + 1]?.id === 'result') update((s) => ({ ...s, ready: true }));
    if (screen.id === 'life') {
      const chosen = lifeFor(adult);
      setLife({ ...life, [adult]: chosen.length === 0 ? 'none' : chosen });
      setPerson(adult, { topics: { ...person.topics, ...Object.fromEntries(LIFE.filter((g) => !chosen.includes(g.id)).flatMap((g) => g.topics.map((id) => [id, false]))) } });
    }
    if (screen.id === 'topics') setPerson(adult, { topics: settle(LIFE.find((g) => g.id === screen.group)?.topics ?? []) });
    if (screen.id === 'health') setPerson(adult, { topics: settle(PRIVATE_TOPICS) });
    if (index + 1 < screens.length) go(index + 1);
    else router.push(`/${locale}/overview`);
  };
  const back = (): void => {
    setProblem(null);
    go(index - 1);
  };

  const life_ = LIFE.find((g) => g.id === screen.group);
  const title = screen.id === 'topics' && life_ ? f.life.groups[life_.id][0] : f.titles[screen.id](who);
  const topicBox = (id: TopicId) => <Check key={id} label={TOPICS[id][locale]} checked={person.topics[id] === true} onChange={(on) => { setPerson(adult, { topics: { ...person.topics, [id]: on } }); }} />;
  const invalid = problem !== null;
  const has = sourcesFor(adult);

  return (
    <form ref={form} className="flow" onSubmit={(e) => { e.preventDefault(); next(); }} noValidate>
      <ol className="chapters" aria-label={f.progress}>
        {f.chapters.map((name, i) => <li key={name} className={i < screen.chapter ? 'done' : undefined} aria-current={i === screen.chapter ? 'step' : undefined}>{name}</li>)}
      </ol>
      <section className="qcard">
        <p className="hint step">{o.step(index + 1)}{count > 1 && screen.chapter >= 2 && screen.id !== 'result' ? <> · <strong className="cap">{who ?? t.common.you}</strong></> : null}</p>
        <h1 ref={heading} tabIndex={-1}>{title}</h1>
        {who !== null && ['basics', 'topics', 'health'].includes(screen.id) ? <p className="note">{f.partnerNote(who)}</p> : null}

        {screen.id === 'place' ? (
          <>
            <Select label={t.pay.provinceTitle} invalid={invalid && !placed && !saved.ready} value={placed || saved.ready ? saved.province : ''} options={[['', t.common.choose], ...byName(t.provinces, locale)]} onChange={(province) => { if (province !== '') { setPlaced(true); setProblem(null); set({ province }); } }} />
            {RESIDENCY ? <Radios legend={RESIDENCY.text[locale]} value={person.answers['person.residency'] as string | undefined} options={(RESIDENCY.choices ?? []).map((c) => [c.value, c.label[locale]] as const)} onChange={(v) => { setProblem(null); answer('person.residency', v); }} /> : null}
            {person.answers['person.residency'] === 'outside' ? <p className="note">{t.overview.notSupported}</p> : null}
          </>
        ) : null}

        {screen.id === 'you' || screen.id === 'partner' ? (
          <>
            <TextField label={`${o.nickname} (${t.common.optional})`} hint={screen.id === 'you' ? f.nameNote : undefined} value={person.name} max={30} onChange={(name) => { setPerson(adult, { name }); }} />
            <DateField label={o.birthDate} hint={o.whyBirth} invalid={invalid} value={person.birthDate} onChange={(birthDate) => { setProblem(null); setPerson(adult, { birthDate }); }} />
            {screen.id === 'partner' && RESIDENCY ? <Radios legend={f.partnerLives(who ?? '')} value={person.answers['person.residency'] as string | undefined} options={(RESIDENCY.choices ?? []).map((c) => [c.value, c.label[locale]] as const)} onChange={(v) => { answer('person.residency', v); }} /> : null}
          </>
        ) : null}

        {screen.id === 'couple' ? (
          <>
            <Radios legend={<span className="hidden">{o.relationship}</span>} value={saved.relationship} options={RELATIONSHIPS.map((r) => [r, t.relationships[r]] as const)}
              onChange={(relationship) => { setProblem(null); set({ relationship, partnerAgreed: relationship === 'couple' && saved.partnerAgreed, people: relationship === 'couple' && saved.people.length < 2 ? [...saved.people, newPerson()] : saved.people }); }} />
            {couple ? <div className="choices"><Check label={o.consent} checked={saved.partnerAgreed} onChange={(partnerAgreed) => { setProblem(null); set({ partnerAgreed }); }} /></div> : null}
            <details><summary>{f.notSureCouple}</summary><p>{o.commonLaw}</p></details>
            {saved.relationship === 'single' ? null : <DateField label={`${o.since} (${t.common.optional})`} hint={o.sinceNote} value={saved.relationshipSince} onChange={(relationshipSince) => { set({ relationshipSince }); }} />}
          </>
        ) : null}

        {screen.id === 'kids' ? (
          <>
            <p>{o.children}. {f.kidsNote}</p>
            {saved.kids.length === 0 ? (
              <div className="choices row">
                <Tile icon="baby" title={f.kidsYes} type="radio" name="kids" checked={false} onChange={() => { setNoKids(false); addKid(); }} />
                <Tile icon="dash" title={f.kidsNo} type="radio" name="kids" checked={noKids} onChange={() => { setNoKids(true); }} />
              </div>
            ) : null}
            {saved.kids.map((k, i) => (
              <fieldset key={k.id} className="box">
                <legend>{kidName(saved, i, t)}</legend>
                <div className="grid">
                  <TextField label={`${o.nickname} (${t.common.optional})`} value={k.name} max={30} onChange={(name) => { setKid(i, { name }); }} />
                  <DateField label={o.birthDate} invalid={invalid && badBirth(k.birthDate)} value={k.birthDate} onChange={(birthDate) => { setProblem(null); setKid(i, { birthDate }); }} />
                </div>
                <Select label={o.custody} value={k.custody} options={CUSTODY.map((c) => [c, t.custody[c]] as const)} onChange={(custody) => { setKid(i, { custody }); }} />
                <button type="button" className="quiet" aria-label={`${t.common.remove}: ${kidName(saved, i, t)}`} onClick={() => { update((s) => ({ ...s, kids: s.kids.filter((x) => x.id !== k.id) }), t.common.removed(kidName(saved, i, t))); }}>{t.common.remove}</button>
              </fieldset>
            ))}
            {saved.kids.length > 0 ? <button type="button" className="second" onClick={addKid}>{o.addChild}</button> : null}
          </>
        ) : null}

        {screen.id === 'sources' ? (
          <fieldset className="field">
            <legend className="hint">{f.pickAll}</legend>
            <div className="choices tiles2">
              {SOURCES.map((s) => (
                <Tile key={s} icon={SOURCE_ICONS[s]} title={f.sources[s][0]} note={f.sources[s][1]} checked={has.includes(s)} onChange={(on) => {
                  setProblem(null);
                  setSources({ ...sources, [adult]: s === 'none' ? (on ? ['none'] : []) : on ? [...has.filter((x) => x !== 'none'), s] : has.filter((x) => x !== s) });
                }} />
              ))}
            </div>
          </fieldset>
        ) : null}

        {screen.id === 'amounts' ? (
          <>
            <p>{o.incomeNote}</p>
            {has.includes('job') ? (
              <>
                {person.pays.map((j, k) => (
                  <fieldset key={j.id} className="box">
                    <legend>{o.job}{person.pays.length > 1 ? ` ${String(k + 1)}` : ''}</legend>
                    <div className="grid">
                      <MoneyField label={o.pay} value={j.cents} onChange={(cents) => { setPerson(adult, { pays: replace(person.pays, k, { cents }) }); }} />
                      <Select label={t.common.howOften} value={j.every} options={(Object.keys(FREQUENCIES) as Frequency[]).map((x) => [x, t.frequency[x]] as const)} onChange={(every) => { setPerson(adult, { pays: replace(person.pays, k, { every }) }); }} />
                    </div>
                    {((pay) => (j.cents > 0 && (j.every !== 'yearly' || pay.unlikely) ? (
                      <div className={pay.unlikely ? 'note warn' : undefined} aria-live="polite">
                        <p className="hint" data-pay-year>{o.payYear(money(pay.yearly, locale, true))}{pay.unlikely ? ` ${o.payUnlikely}` : ''}</p>
                        {pay.unlikely ? <Check label={o.payConfirm(money(pay.yearly, locale, true))} checked={surePay.includes(j.id)} onChange={(on) => { setProblem(null); setSurePay(on ? [...surePay, j.id] : surePay.filter((x) => x !== j.id)); }} /> : null}
                      </div>
                    ) : null))(payCheck(j))}
                    <p className="hint">{o.hourly}</p>
                    <details open={j.province !== saved.province}>
                      <summary>{f.otherProvince}</summary>
                      <Select label={o.workProvince} value={j.province} options={byName(t.provinces, locale)} onChange={(province) => { setPerson(adult, { pays: replace(person.pays, k, { province }) }); }} />
                    </details>
                    {person.pays.length > 1 ? <button type="button" className="quiet" aria-label={`${t.common.remove}: ${o.job} ${String(k + 1)}`} onClick={() => { setPerson(adult, { pays: person.pays.filter((x) => x.id !== j.id) }); }}>{t.common.remove}</button> : null}
                  </fieldset>
                ))}
                <button type="button" className="second" onClick={() => { setPerson(adult, { pays: [...person.pays, { id: newId(), cents: 0, every: 'biweekly', province: saved.province }] }); }}>{f.secondJob}</button>
              </>
            ) : null}
            {has.includes('self') ? (
              <fieldset className="box">
                <legend>{f.sources.self[0]}</legend>
                <MoneyField key={`self${String(adult)}`} label={o.self} value={person.selfEmploymentCents} onChange={(selfEmploymentCents) => { setPerson(adult, { selfEmploymentCents }); }} />
              </fieldset>
            ) : null}
            {has.includes('other') ? (
              <>
                {person.others.map((x, k) => (
                  <fieldset key={x.id} className="box">
                    <legend>{o.otherIncome}{person.others.length > 1 ? ` ${String(k + 1)}` : ''}</legend>
                    <div className="grid">
                      <Select label={f.kind} value={x.kind} options={INCOME_KINDS.map((kind) => [kind, t.incomeKinds[kind]] as const)} onChange={(kind) => { setPerson(adult, { others: replace(person.others, k, { kind }) }); }} />
                      <MoneyField label={o.perYear} value={x.cents} onChange={(cents) => { setPerson(adult, { others: replace(person.others, k, { cents }) }); }} />
                    </div>
                    {person.others.length > 1 ? <button type="button" className="quiet" aria-label={`${t.common.remove}: ${t.incomeKinds[x.kind]}`} onClick={() => { setPerson(adult, { others: person.others.filter((y) => y.id !== x.id) }); }}>{t.common.remove}</button> : null}
                  </fieldset>
                ))}
                <button type="button" className="second" onClick={() => { setPerson(adult, { others: [...person.others, { id: newId(), kind: 'interest', cents: 0 }] }); }}>{o.addIncome}</button>
              </>
            ) : null}
          </>
        ) : null}

        {screen.id === 'filed' && FILED ? (
          <>
            <Ask key={adult} question={{ ...FILED, text: { en: f.filedText(who), fr: f.filedText(who) } }} value={person.answers['person.filedLatestReturn']} onAnswer={(v) => { answer('person.filedLatestReturn', v); }} />
            <details key={`older${String(adult)}${String(person.answers['person.filedLatestReturn'])}`} open={person.answers['person.filedLatestReturn'] === false || person.unfiled.length > 0}>
              <summary>{o.unfiled}</summary>
              <p className="hint">{o.unfiledNote}</p>
              <div className="choices row">{[year - 2, year - 3, year - 4].map(String).map((y) => <Check key={y} label={y} checked={person.unfiled.includes(y)} onChange={(on) => { setPerson(adult, { unfiled: on ? [...person.unfiled, y].sort() : person.unfiled.filter((x) => x !== y) }); }} />)}</div>
            </details>
          </>
        ) : null}

        {screen.id === 'result' ? <FirstResult /> : null}

        {screen.id === 'basics' ? BASICS.filter((q) => saved.province === 'on' || !ONTARIO_ONLY.has(q.input)).map((q) => <Ask key={`${String(adult)}${q.input}`} question={q} value={person.answers[q.input]} onAnswer={(v) => { answer(q.input, v); }} />) : null}

        {screen.id === 'life' ? (
          <fieldset className="field">
            <legend className="hint">{f.life.note}</legend>
            <div className="choices tiles2">
              {LIFE.map((g) => <Tile key={g.id} icon={g.icon} title={f.life.groups[g.id][0]} note={f.life.groups[g.id][1]} checked={lifeFor(adult).includes(g.id)} onChange={(on) => { setLife({ ...life, [adult]: on ? [...lifeFor(adult), g.id] : lifeFor(adult).filter((x) => x !== g.id) }); }} />)}
            </div>
            <div className="choices"><Tile icon="dash" title={f.life.none} checked={life[adult] === 'none'} onChange={(on) => { setLife({ ...life, [adult]: on ? 'none' : [] }); }} /></div>
          </fieldset>
        ) : null}

        {screen.id === 'topics' && life_ ? (
          <fieldset className="field">
            <legend className="hint">{f.tick}</legend>
            <div className="choices">{life_.topics.map(topicBox)}</div>
          </fieldset>
        ) : null}

        {screen.id === 'private' ? (
          <>
            <p>{o.sensitiveNote}</p>
            <Waiting />
            <Radios legend={<span className="hidden">{f.private}</span>} value={person.sensitive ? 'yes' : 'no'} options={[['yes', f.privateYes], ['no', f.privateNo]]} onChange={(v) => { setPerson(adult, { sensitive: v === 'yes' }); }} />
          </>
        ) : null}

        {screen.id === 'health' ? (
          <>
            {PRIVATE_BASICS.map((q) => <Ask key={`${String(adult)}${q.input}`} question={q} value={person.answers[q.input]} onAnswer={(v) => { answer(q.input, v); }} />)}
            <fieldset className="field">
              <legend>{f.tick}</legend>
              <div className="choices">{PRIVATE_TOPICS.map(topicBox)}</div>
            </fieldset>
          </>
        ) : null}

        {screen.id === 'receives' ? (
          <fieldset className="field">
            <legend className="hint">{o.receivesNote}</legend>
            <div className="choices">{receivesFor(adult).map((r) => <Check key={r.key} label={r.name} checked={saved.claims[r.key] === 'receiving'} onChange={(on) => { setReceives(r, on); }} />)}</div>
          </fieldset>
        ) : null}

        {screen.id === 'notice' ? (
          <>
            <p>{o.pastNote}</p>
            <div className="grid">
              {[year - 1, year - 2].map((y) => (
                <MoneyField key={`${String(adult)}${String(y)}`} label={o.pastNet(y)} value={person.net[String(y)] ?? 0} onChange={(cents) => {
                  const rest = without(person.net, String(y));
                  setPerson(adult, { net: cents === 0 ? rest : { ...rest, [String(y)]: cents } });
                }} />
              ))}
            </div>
            <details>
              <summary>{o.savings}</summary>
              <MoneyField key={`pension${String(adult)}`} label={o.retirementPlan} value={person.retirementPlanCents} onChange={(retirementPlanCents) => { setPerson(adult, { retirementPlanCents }); }} />
              <MoneyField key={`rrsp${String(adult)}`} label={o.rrsp} value={person.rrspCents} onChange={(rrspCents) => { setPerson(adult, { rrspCents }); }} />
              <MoneyField key={`fhsa${String(adult)}`} label={o.fhsa} value={person.fhsaCents} onChange={(fhsaCents) => { setPerson(adult, { fhsaCents }); }} />
              {((limits) => (limits ? (
                <div aria-live="polite" data-savings-notes>
                  {limits.rrsp === 'limit' ? <p className="note warn">{o.rrspLimit(money(limits.rrspLimit, locale, true))}</p> : limits.rrsp === 'rate' ? <p className="note warn">{o.rrspRate(percent(limits.rrspShare, locale))}</p> : null}
                  {limits.fhsa === 'over' ? <p className="note warn">{o.fhsaOver(money(limits.fhsaYear, locale, true), money(limits.fhsaMost, locale, true))}</p> : limits.fhsa === 'carry' ? <p className="note warn">{o.fhsaCarry(money(limits.fhsaYear, locale, true), money(limits.fhsaMost, locale, true))}</p> : null}
                  {limits.overIncome ? <p className="note warn">{o.overIncome}</p> : null}
                </div>
              ) : null))(((table) => (table ? savingsCheck(person, table) : null))(facts?.tables[String(year)]?.federal))}
            </details>
          </>
        ) : null}

        {problem === null ? null : <p role="alert" className="error">{problem}</p>}
        {problem === t.common.needAdult ? <p><Link href={`/${locale}/ready`}>{t.footer.ready}</Link></p> : null}
      </section>

      <aside className="side">
        <Icon name={(['overview', 'settings', 'pay', 'star'] as const)[screen.chapter]} />
        <h2>{f.whyTitle}</h2>
        <p>{f.why[screen.id]}</p>
        <p className="hint lock"><Icon name="lock" />{f.safe}</p>
      </aside>

      <div className="bar">
        {index > 0 ? <button type="button" className="second" onClick={back}>{t.common.back}</button> : null}
        {screen.id === 'result' ? <Link className="button second" href={`/${locale}/overview`}>{f.toPlan}</Link> : null}
        <button type="submit">{screen.id === 'result' ? f.more : index + 1 === screens.length ? o.finish : t.common.next}</button>
      </div>
    </form>
  );
}

/** What the first answers already show, before anything optional is asked. */
function FirstResult() {
  const { t, locale, saved } = useStore();
  const results = useResults();
  const f = t.flow;
  if (!results) return <p role="status" className="wait">{t.common.loading}</p>;
  const tax = results.situation.tax ? kept(results.situation.tax, null) : null;
  const likely = suggested(results.all, results.situation.tax?.choices, isCouple(saved) ? 2 : 1).filter((a) => a.program.type !== 'loan');
  const check = worthChecking(results.all);
  return (
    <>
      <dl className="stats">
        <div><dt>{f.keep}</dt><dd>{tax ? money(Math.round(tax.keep / 12), locale, true) : '–'}</dd></div>
        {likely.length > 0 ? <div className="money-found"><dt>{f.found}</dt><dd>{String(likely.length)}</dd></div> : null}
        {check.length > 0 ? <div className={likely.length > 0 ? undefined : 'money-found'}><dt>{f.open}</dt><dd>{String(check.length)}</dd></div> : null}
      </dl>
      {tax && !tax.complete ? <p className="note">{t.overview.noProvince}</p> : null}
      {likely.length > 0 ? <><h2>{f.found}</h2><ul className="rows">{likely.slice(0, 3).map((a) => <li key={a.key} className="line"><span>{a.program.name[locale]}</span><strong>{a.value.kind === 'unknown' ? null : amountText(a, locale, t)}</strong></li>)}</ul></> : null}
      {check.length > 0 ? <><h2>{f.checkFirst}</h2><ul className="rows">{check.slice(0, 4).map((a) => <li key={a.key} className="line"><span>{a.program.name[locale]}</span><span className="hint">{t.benefits.toAnswer(a.ask.length)}</span></li>)}</ul></> : null}
      <p>{f.moreNote}</p>
    </>
  );
}

/** Names the well-known programs that depend on a private answer, so that the choice is an informed one. */
function Waiting() {
  const { t, locale } = useStore();
  const results = useResults();
  const names = !results ? [] : worthChecking(results.all).filter((a) => a.ask.some((m) => m.need === 'question' && QUESTIONS.some((q) => q.input === m.input && isSensitive(q)))).map((a) => a.program.name[locale]);
  return names.length === 0 ? null : <div className="note"><p>{t.flow.waiting}</p><ul>{names.slice(0, 5).map((n) => <li key={n}>{n}</li>)}</ul></div>;
}
