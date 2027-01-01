import type { Answer } from './rules.ts';

/**
 * Every question the site can ask. It lives beside the engine, not in the site's text file, so that a test can prove
 * that each input used by a program is either asked here or worked out in household.ts.
 */
export interface Words {
  en: string;
  fr: string;
}
export type TopicId = keyof typeof TOPICS;
export interface Question {
  input: string;
  topic: TopicId;
  /** Other topics that need the same answer. */
  also?: TopicId[];
  /** The answer when the topic is turned down, if it is not simply no, zero or none. */
  whenOff?: Answer;
  kind: 'yesno' | 'money' | 'number' | 'choice';
  text: Words;
  choices?: { value: string; label: Words }[];
}

const w = (en: string, fr: string): Words => ({ en, fr });

/** "What applies to you?" Choosing "no" answers every question in the topic with no, zero or none. `core` is always asked. */
export const TOPICS = {
  core: w('About you', 'À propos de vous'),
  jobloss: w('I lost my job, or my hours or pay were cut', 'J’ai perdu mon emploi, ou mes heures ou ma paie ont été réduites'),
  leave: w('I am off work because I am sick or caring for someone', 'Je suis en congé parce que je suis malade ou que je m’occupe d’un proche'),
  baby: w('I am expecting, adopting or have a new baby', 'J’attends un enfant, j’adopte ou j’ai un nouveau-né'),
  children: w('I pay for child care or save for a child’s education', 'Je paie des frais de garde ou j’épargne pour les études d’un enfant'),
  studies: w('I am studying or about to start', 'J’étudie ou je commence bientôt'),
  loans: w('I have a student loan', 'J’ai un prêt étudiant'),
  trades: w('I work in the trades or as an apprentice', 'Je travaille dans un métier ou comme apprenti'),
  work: w('I pay my own costs for work, or pay union or professional dues', 'Je paie moi-même des dépenses de travail, ou des cotisations syndicales ou professionnelles'),
  jobs: w('I am a teacher, support worker, driver, member of the clergy, emergency volunteer or national team athlete', 'Je suis enseignant, préposé, chauffeur, membre du clergé, volontaire d’urgence ou athlète d’une équipe nationale'),
  disability: w('I have a disability or a lasting health condition', 'J’ai un handicap ou un problème de santé durable'),
  health: w('I pay for medical costs, or have no dental insurance', 'Je paie des frais médicaux, ou je n’ai pas d’assurance dentaire'),
  caregiver: w('I support a relative because of their health', 'Je soutiens un proche en raison de sa santé'),
  retirement: w('I am 59 or older, or receive a pension', 'J’ai 59 ans ou plus, ou je reçois une pension'),
  loss: w('Someone close to me has died or is missing', 'Un proche est décédé ou est porté disparu'),
  military: w('I or a family member served in the military or RCMP', 'Un membre de ma famille ou moi avons servi dans les forces armées ou la GRC'),
  home: w('I am buying or building a home, or getting one from family', 'J’achète ou je construis une habitation, ou j’en reçois une d’un proche'),
  renovation: w('I am renovating to save energy, or for a senior or a person with a disability', 'Je rénove pour économiser l’énergie, ou pour une personne âgée ou handicapée'),
  moving: w('I moved for work or school', 'J’ai déménagé pour le travail ou les études'),
  saving: w('I save, invest, pay into a work pension or donate money', 'J’épargne, j’investis, je cotise à un régime de pension au travail ou je fais des dons'),
  support: w('I am separated or divorced', 'Je suis séparé ou divorcé'),
  north: w('I live in a northern or remote place', 'J’habite une région nordique ou éloignée'),
  fishing: w('I fish for a living', 'Je vis de la pêche'),
  car: w('I am buying or leasing an electric vehicle, or giving or getting a used one in the family', 'J’achète ou je loue un véhicule électrique, ou un véhicule d’occasion est donné dans ma famille'),
  land: w('I farm, or own farmland, a forest, a wetland or a heritage building', 'Je suis agriculteur, ou je possède une terre agricole, une forêt, un milieu humide ou un bâtiment patrimonial'),
  business: w('I am starting or growing a small business', 'Je lance ou je développe une petite entreprise'),
  mishap: w('I had an accident, a flood, storm damage or a property fraud, was hurt by a crime, or got sick on a trip', 'J’ai subi un accident, une inondation, des dommages de tempête, une fraude immobilière ou un crime, ou je suis tombé malade en voyage'),
  assistance: w('I need help to pay for food or housing, or I receive social assistance or workers’ compensation', 'J’ai besoin d’aide pour payer la nourriture ou le logement, ou je reçois de l’aide sociale ou des indemnités pour accident du travail'),
  newcomer: w('I am a refugee, or I trained for my job outside Canada', 'Je suis réfugié, ou j’ai été formé à l’étranger'),
  indigenous: w('I am First Nations, Inuit or Métis', 'Je suis membre des Premières Nations, Inuit ou Métis'),
  arts: w('I want to learn French or English', 'Je veux apprendre le français ou l’anglais'),
  losses: w('I sold a home, business or investment, or have special tax matters', 'J’ai vendu une habitation, une entreprise ou un placement, ou j’ai une situation fiscale particulière'),
  custody: w('I was in prison, or I have special tax status', 'J’ai été en prison, ou j’ai un statut fiscal particulier'),
} as const;

const list: Question[] = [];
let topic: TopicId = 'core';
const add = (input: string, kind: Question['kind'], en: string, fr: string, choices?: [string, string, string][]): void => {
  list.push({ input, topic, kind, text: w(en, fr), ...(choices ? { choices: choices.map(([value, e, f]) => ({ value, label: w(e, f) })) } : {}) });
};
const yes = (input: string, en: string, fr: string): void => { add(input, 'yesno', en, fr); };
const money = (input: string, en: string, fr: string): void => { add(input, 'money', en, fr); };
const count = (input: string, en: string, fr: string): void => { add(input, 'number', en, fr); };

add('person.residency', 'choice', 'Do you live in Canada and pay tax here?', 'Habitez-vous au Canada et y payez-vous vos impôts?', [
  ['all-year', 'Yes, all year', 'Oui, toute l’année'], ['part-year', 'I arrived or left this year', 'Je suis arrivé ou parti cette année'], ['outside', 'No', 'Non']]);
add('person.immigrationStatus', 'choice', 'What is your status in Canada?', 'Quel est votre statut au Canada?', [
  ['citizen', 'Canadian citizen', 'Citoyen canadien'], ['permanent-resident', 'Permanent resident', 'Résident permanent'], ['protected-person', 'Protected person or refugee', 'Personne protégée ou réfugié'],
  ['registered-indian', 'Registered under the Indian Act, not a citizen', 'Inscrit en vertu de la Loi sur les Indiens, sans citoyenneté'], ['temporary-resident-under-18-months', 'Temporary resident for less than 18 months', 'Résident temporaire depuis moins de 18 mois'], ['temporary-resident-18-months', 'Temporary resident for 18 months or more, with a valid permit', 'Résident temporaire depuis 18 mois ou plus, avec un permis valide'], ['other', 'Something else', 'Autre']]);
yes('person.filedLatestReturn', 'Did you file your latest tax return?', 'Avez-vous produit votre dernière déclaration de revenus?');
yes('child.hasDisabilityTaxCredit', 'Has CRA approved this child for the Disability Tax Credit?', 'L’ARC a-t-elle approuvé le crédit d’impôt pour personnes handicapées pour cet enfant?');
yes('person.livedInOwnedHomeLast4Years', 'This year or in the last 4 years, did you live in a home that you or your partner owned?', 'Cette année ou au cours des quatre dernières, avez-vous habité un logement dont vous ou votre conjoint étiez propriétaire?');
yes('person.hasOntarioHealthCard', 'Do you have an Ontario health card?', 'Avez-vous une carte Santé de l’Ontario?');
money('household.rentPaidLastYear', 'How much rent did your household pay last year for your main home?', 'Combien votre ménage a-t-il payé de loyer l’an dernier pour votre résidence principale?');
money('household.propertyTaxPaidLastYear', 'How much property tax did you pay last year on your main home? Enter 0 if you rent.', 'Combien avez-vous payé d’impôt foncier l’an dernier pour votre résidence principale? Inscrivez 0 si vous êtes locataire.');
yes('person.livesInNorthernOntario', 'Do you live in Northern Ontario? That is Algoma, Cochrane, Kenora, Manitoulin, Nipissing, Parry Sound, Rainy River, Sudbury, Thunder Bay or Timiskaming.', 'Habitez-vous dans le Nord de l’Ontario, soit Algoma, Cochrane, Kenora, Manitoulin, Nipissing, Parry Sound, Rainy River, Sudbury, Thunder Bay ou Timiskaming?');
yes('household.youthHavePrivateDrugPlan', 'Does a private plan pay for drugs for the people under 25 in your home?', 'Un régime privé paie-t-il les médicaments des personnes de moins de 25 ans de votre foyer?');
yes('child.hasSevereDisabilityWithExtraCosts', 'Does this child live at home and have a severe disability that brings extra costs?', 'Cet enfant vit-il à la maison et a-t-il un handicap grave qui entraîne des frais supplémentaires?');
yes('household.paysElectricityBill', 'Does your household pay its own electricity bill?', 'Votre ménage paie-t-il sa propre facture d’électricité?');
yes('household.hasSmartThermostatAndCentralAir', 'Do you have a smart thermostat that controls central air conditioning or a central heat pump?', 'Avez-vous un thermostat intelligent qui commande un climatiseur central ou une thermopompe centrale?');
yes('child.needsExtraHelpDueToDisability', 'Does this child need extra help each day because of a physical or developmental disability?', 'Cet enfant a-t-il besoin d’aide supplémentaire chaque jour en raison d’un handicap physique ou d’une déficience intellectuelle?');
yes('child.hasAutismDiagnosis', 'Does this child have a written autism diagnosis?', 'Cet enfant a-t-il un diagnostic écrit d’autisme?');

topic = 'jobloss';
yes('person.lostInsurableJobThroughNoFault', 'Did you lose your job for a reason that was not your fault, such as a layoff?', 'Avez-vous perdu votre emploi sans en être responsable, par exemple lors d’une mise à pied?');
yes('person.withoutWorkAndPay7Days', 'Have you been without work and pay for at least 7 days in a row?', 'Avez-vous été sans travail ni paie pendant au moins 7 jours de suite?');
yes('person.availableAndLookingForWork', 'Are you looking for a job, and could you start work now?', 'Cherchez-vous un emploi, et pourriez-vous commencer à travailler maintenant?');
yes('person.insurableHoursMeetRegionalMinimum', 'Did you work enough insured hours to get EI in your region? Service Canada lists the number.', 'Avez-vous travaillé assez d’heures assurables pour avoir droit à l’assurance-emploi dans votre région? Service Canada en publie le nombre.');
yes('person.inLabourDispute', 'Are you off work because of a strike or lockout?', 'Êtes-vous sans travail à cause d’une grève ou d’un lock-out?');
yes('person.employmentEnded', 'Has your job with the employer who owes you money ended?', 'Votre emploi chez l’employeur qui vous doit de l’argent a-t-il pris fin?');
yes('person.formerEmployerInsolvent', 'Is that employer bankrupt, or has a receiver taken it over?', 'Cet employeur est-il en faillite, ou un séquestre en a-t-il pris le contrôle?');
money('person.unpaidWagesFromInsolventEmployer', 'How much in pay, vacation or severance does a bankrupt employer owe you?', 'Combien un employeur en faillite vous doit-il en salaire, vacances ou indemnités?');
count('person.employerInsolvencyYear', 'In what year did that employer go bankrupt?', 'En quelle année cet employeur a-t-il fait faillite?');
yes('person.controlledOrManagedInsolventEmployer', 'Did you own, control or manage that employer?', 'Étiez-vous propriétaire, dirigeant ou gestionnaire de cet employeur?');
money('person.usualWeeklyPay', 'What was your usual weekly pay before tax?', 'Quelle était votre paie hebdomadaire habituelle avant impôt?');
yes('person.receivesEiRegularOrFishing', 'Do you receive EI regular or fishing benefits now?', 'Recevez-vous actuellement des prestations régulières ou de pêcheur de l’AE?');
yes('person.takingOrPlanningCourse', 'Are you taking a course, or planning to?', 'Suivez-vous une formation, ou prévoyez-vous en suivre une?');
yes('person.seasonalWorkerInListedEiRegion', 'Do you do seasonal work in Atlantic Canada, Yukon outside Whitehorse, or one of these Quebec regions: Gaspésie, Lower St. Lawrence, North Shore, Central, Chicoutimi or Northwestern Quebec? St. John’s does not count.', 'Faites-vous un travail saisonnier au Canada atlantique, au Yukon hors de Whitehorse, ou dans l’une de ces régions du Québec : Gaspésie, Bas-Saint-Laurent, Côte-Nord, Centre, Chicoutimi ou Nord-Ouest? St. John’s ne compte pas.');
yes('person.threeEiClaimsIn5YearsTwoSameSeason', 'In the last 5 years, did you have at least 3 EI claims, with 2 that began around this time of year?', 'Au cours des 5 dernières années, avez-vous eu au moins 3 demandes d’AE, dont 2 qui ont commencé vers cette période de l’année?');
yes('person.employerAppliesForWorkSharing', 'Is your employer cutting hours, and does it have or want a Work-Sharing agreement?', 'Votre employeur réduit-il les heures, et a-t-il ou veut-il une entente de Travail partagé?');
yes('person.laidOffOrLongUnemployedAndWantsTraining', 'Do you want training for a new job after a layoff, or after 12 weeks or more without work on a low income?', 'Voulez-vous une formation pour un nouvel emploi après une mise à pied, ou après 12 semaines ou plus sans travail avec un faible revenu?');

topic = 'leave';
yes('person.unableToWorkForMedicalReasons', 'Are you unable to work because of illness, injury or quarantine?', 'Êtes-vous incapable de travailler en raison d’une maladie, d’une blessure ou d’une quarantaine?');
count('person.insurableHoursSinceLastClaim', 'About how many hours did you work in the last 52 weeks, or since your last EI claim?', 'Environ combien d’heures avez-vous travaillées au cours des 52 dernières semaines, ou depuis votre dernière demande d’assurance-emploi?');
yes('person.weeklyEarningsDownOver40Percent', 'Has your weekly pay dropped by more than 40%?', 'Votre paie hebdomadaire a-t-elle baissé de plus de 40 %?');
yes('person.selfEmployedEiAgreementOver12Months', 'If you are self-employed, did you sign up for EI more than 12 months ago?', 'Si vous travaillez à votre compte, avez-vous adhéré à l’assurance-emploi il y a plus de 12 mois?');
yes('person.selfEmployedWorkTimeDownOver40Percent', 'If you are self-employed, has your work time dropped by more than 40%?', 'Si vous travaillez à votre compte, votre temps de travail a-t-il diminué de plus de 40 %?');
yes('person.caringForCriticallyIllPerson', 'Are you caring for someone who is critically ill or injured?', 'Vous occupez-vous d’une personne gravement malade ou blessée?');
yes('person.caringForPersonAtEndOfLife', 'Are you caring for someone at risk of dying within 26 weeks?', 'Vous occupez-vous d’une personne qui risque de mourir d’ici 26 semaines?');
yes('person.isFamilyOrLikeFamilyOfPersonCaredFor', 'Is that person family, or do they think of you as family?', 'Cette personne est-elle un membre de votre famille, ou vous considère-t-elle comme tel?');
count('person.ageOfPersonCaredFor', 'How old is the person you care for?', 'Quel âge a la personne dont vous vous occupez?');

topic = 'baby';
yes('person.pregnantOrRecentlyGaveBirth', 'Are you pregnant, or did you recently give birth?', 'Êtes-vous enceinte ou avez-vous récemment accouché?');
yes('person.caringForNewbornOrNewlyAdoptedChild', 'Are you taking time off to care for a newborn or newly adopted child?', 'Prenez-vous un congé pour vous occuper d’un nouveau-né ou d’un enfant nouvellement adopté?');
yes('person.childArrivingByAdoptionOrSurrogacy', 'Is a child joining your family through adoption or surrogacy?', 'Un enfant se joint-il à votre famille par adoption ou gestation pour autrui?');
yes('person.choosesExtendedParentalBenefits', 'Would you take the longer parental leave, with lower weekly payments?', 'Prendriez-vous le congé parental prolongé, avec des versements hebdomadaires moins élevés?');
yes('person.adoptionFinalizedThisYear', 'Did an adoption become final this year?', 'Une adoption a-t-elle été finalisée cette année?');
yes('person.adoptedChildUnder18', 'Was the adopted child under 18?', 'L’enfant adopté avait-il moins de 18 ans?');
money('family.fertilityCostsInCanada', 'How much did you pay for fertility treatment, egg or sperm freezing, or surrogacy in Canada? Leave out what insurance paid.', 'Combien avez-vous payé au Canada pour un traitement de fertilité, la congélation d’ovules ou de sperme, ou une mère porteuse? Ne comptez pas ce que l’assurance a payé.');
money('person.eligibleAdoptionExpenses', 'How much did the adoption cost you in total?', 'Combien l’adoption vous a-t-elle coûté au total?');
yes('child.adoptedFromOntarioSocietyCare', 'Did you adopt this child, or take legal custody, from the care of an Ontario children’s aid society?', 'Avez-vous adopté cet enfant, ou obtenu sa garde légale, alors qu’une société d’aide à l’enfance de l’Ontario en avait la charge?');
yes('person.wantsFertilityTreatment', 'Do you want fertility treatment, or to freeze eggs or sperm before medical treatment?', 'Voulez-vous un traitement de fertilité, ou congeler des ovules ou du sperme avant un traitement médical?');

topic = 'children';
money('family.unreimbursedChildCareExpenses', 'How much do you pay for child care or day camps in a year?', 'Combien payez-vous par année en frais de garde ou de camps de jour?');
yes('person.childCareLetsParentsWorkStudyOrResearch', 'Is the care so that you can work, study or run a business?', 'Ces frais vous permettent-ils de travailler, d’étudier ou d’exploiter une entreprise?');
count('family.dependentChildrenWithInfirmity', 'How many children 16 or older depend on you because of an impairment?', 'Combien d’enfants de 16 ans ou plus dépendent de vous en raison d’une déficience?');
money('child.respContributionsThisYear', 'How much will go into this child’s RESP this year?', 'Combien sera versé dans le REEE de cet enfant cette année?');
yes('child.respRuleForAge16And17Met', 'By the end of the year this child turned 15, did the RESP have $2,000, or $100 in each of four years?', 'À la fin de l’année de ses 15 ans, le REEE de cet enfant avait-il reçu 2 000 $, ou 100 $ pendant quatre années?');
yes('child.receivesChildBenefitOrSpecialAllowanceEver', 'Has anyone received the Canada Child Benefit or a special allowance for this child?', 'Quelqu’un a-t-il déjà reçu l’Allocation canadienne pour enfants ou une allocation spéciale pour cet enfant?');
yes('child.receivesSpecialAllowance', 'Is this child in care, with a children’s special allowance paid for them?', 'Cet enfant est-il pris en charge, avec une allocation spéciale pour enfants versée pour lui?');
yes('person.wantsToSaveForEducation', 'Do you want to save for a child’s education?', 'Voulez-vous épargner pour les études d’un enfant?');
yes('child.francophoneStudentGrade8To10', 'Is this child a French-speaking student in Grade 8, 9 or 10, and a citizen or permanent resident?', 'Cet enfant est-il un élève francophone de la 8e, 9e ou 10e année, et citoyen ou résident permanent?');
yes('child.attendsPrivateUnsubsidizedSchool', 'Does this child go to a private school that gets no government money?', 'Cet enfant fréquente-t-il une école privée non subventionnée?');
yes('person.usesOrNeedsLicensedChildCareOrCamp', 'Do you use or need licensed child care, a camp, or a school board’s before- or after-school program?', 'Utilisez-vous ou cherchez-vous un service de garde agréé, un camp ou un programme avant ou après l’école d’un conseil scolaire?');

topic = 'studies';
yes('household.livedInStudentResidenceLastYear', 'Did you live in a university or college residence last year?', 'Avez-vous habité une résidence universitaire ou collégiale l’an dernier?');
const TIME: [string, string, string][] = [['full-time', 'Full-time', 'À temps plein'], ['part-time', 'Part-time', 'À temps partiel'], ['none', 'Not studying', 'Je n’étudie pas']];
add('person.studentStatus', 'choice', 'Are you studying full-time or part-time?', 'Étudiez-vous à temps plein ou à temps partiel?', TIME);
yes('person.isHighSchoolStudent', 'Are you still in high school?', 'Êtes-vous encore à l’école secondaire?');
yes('person.wantsToFinishHighSchoolOrTrade', 'Do you want to go back and finish high school, or learn a trade at a vocational school?', 'Voulez-vous retourner terminer vos études secondaires ou apprendre un métier en formation professionnelle?');
yes('person.alreadyReceivedPerspectiveScholarship', 'Did you already receive a Québec Perspective Scholarship for this program of study?', 'Avez-vous déjà reçu une bourse Perspective Québec pour ce programme d’études?');
yes('person.inFinalMandatoryInternshipInQuebec', 'Are you in the last required internship of a program in education, health or social services in Quebec?', 'Faites-vous le dernier stage obligatoire d’un programme en éducation, en santé ou en services sociaux au Québec?');
yes('person.isUndergraduate', 'Is it an undergraduate, college or trades program?', 'S’agit-il d’un programme de premier cycle, collégial ou de métier?');
yes('person.studentAidCountsParents', 'Does your student aid application count your parents’ income?', 'Votre demande d’aide aux études tient-elle compte du revenu de vos parents?');
money('person.parentsGrossIncome', 'What did your parents earn together last year, before tax? Enter 0 if it is not counted.', 'Combien vos parents ont-ils gagné ensemble l’an dernier, avant impôt? Inscrivez 0 si ce revenu ne compte pas.');
count('person.parentsFamilySize', 'How many people are in your parents’ family, counting you? Enter 0 if it is not counted.', 'Combien de personnes compte la famille de vos parents, vous compris? Inscrivez 0 si elle ne compte pas.');
yes('person.inDesignatedProgram', 'Is your program approved for student aid? Your school can tell you.', 'Votre programme est-il admissible à l’aide aux étudiants? Votre école peut vous le dire.');
yes('person.schoolEligibleForFederalAid', 'Does your school accept federal student aid?', 'Votre école est-elle admissible à l’aide fédérale aux étudiants?');
yes('person.schoolEligibleForFullTimeGrant', 'Is your school a public one, or otherwise approved for the full-time grant?', 'Votre école est-elle publique, ou autrement admissible à la bourse pour études à temps plein?');
yes('person.hasAssessedStudentNeed', 'Did your student aid application show that you need help paying?', 'Votre demande d’aide aux étudiants a-t-elle établi un besoin financier?');
yes('person.restrictedFromStudentAid', 'Have you been told you cannot get student aid, for example after a default?', 'Vous a-t-on dit que vous ne pouvez pas recevoir d’aide aux étudiants, par exemple après un défaut de paiement?');
yes('person.livedInProvince12Months', 'Have you lived in your province for 12 months without being a full-time student?', 'Avez-vous habité votre province pendant 12 mois sans être étudiant à temps plein?');
yes('person.passedCoursesFromPastGrants', 'Did you pass the courses you got past grants for, or is this your first grant?', 'Avez-vous réussi les cours pour lesquels vous avez reçu des bourses, ou est-ce votre première bourse?');
yes('person.needRemainsAfterPartTimeGrant', 'After the part-time grant, would you still need money for school?', 'Après la bourse pour études à temps partiel, auriez-vous encore besoin d’argent pour vos études?');
money('person.eligibleTuitionFees', 'How much tuition did you pay, or will you pay, this year?', 'Combien avez-vous payé, ou paierez-vous, en frais de scolarité cette année?');
yes('person.coursesArePostSecondary', 'Are the courses at the post-secondary level?', 'Les cours sont-ils de niveau postsecondaire?');
yes('person.coursesBuildJobSkills', 'Do the courses give you skills for a job?', 'Les cours vous donnent-ils des compétences pour un emploi?');
yes('person.tuitionPaidByEmployerOrProgram', 'Did an employer or a program pay the tuition for you?', 'Un employeur ou un programme a-t-il payé les frais à votre place?');
money('person.trainingCreditLimit', 'What is your Canada training credit limit? It is on your notice of assessment.', 'Quel est votre plafond du crédit canadien pour la formation? Il figure sur votre avis de cotisation.');
money('person.trainingCreditClaimed', 'How much of the Canada training credit will you claim this year?', 'Quel montant du crédit canadien pour la formation demanderez-vous cette année?');
yes('person.fullTimeStudentOver13Weeks', 'Were you a full-time student for more than 13 weeks this year?', 'Avez-vous été étudiant à temps plein pendant plus de 13 semaines cette année?');
yes('person.needsEducationServicesOrEquipment', 'Do you need services or equipment to study because of a disability?', 'Avez-vous besoin de services ou d’équipement pour étudier en raison d’un handicap?');
yes('person.inOntarioHealthProgramForLearnAndStay', 'Are you studying nursing, paramedicine, medical laboratory work or family medicine in Ontario?', 'Étudiez-vous en soins infirmiers, en soins paramédicaux, en laboratoire médical ou en médecine familiale en Ontario?');
yes('person.wasInCareAtAge18', 'Were you in the care of an Ontario children’s aid society just before you turned 18?', 'Étiez-vous pris en charge par une société d’aide à l’enfance de l’Ontario juste avant vos 18 ans?');
yes('person.wasInBcGovernmentCare', 'Were you ever in the care of the B.C. government as a child or youth, for example in foster care or on a youth agreement?', 'Avez-vous déjà été pris en charge par le gouvernement de la Colombie-Britannique pendant l’enfance ou la jeunesse, par exemple en famille d’accueil ou par une entente avec les jeunes?');
yes('person.isNursingStudent', 'Are you studying nursing?', 'Étudiez-vous en soins infirmiers?');
yes('person.isOrWasInExtendedSocietyCare', 'Are you, or were you ever, in the extended care of an Ontario children’s aid society? It used to be called Crown wardship.', 'Êtes-vous, ou avez-vous déjà été, confié aux soins prolongés d’une société d’aide à l’enfance de l’Ontario? On disait autrefois « pupille de la Couronne ».');
yes('person.isOrWillBeGraduateStudentInOntario', 'Are you in, or applying to, a master’s or doctoral program in Ontario?', 'Êtes-vous inscrit à la maîtrise ou au doctorat en Ontario, ou comptez-vous l’être?');
yes('person.isIndigenousStudentInOntario', 'Are you a First Nations, Inuit or Métis student at an Ontario public college, university or Indigenous institute?', 'Êtes-vous un étudiant des Premières Nations, inuit ou métis dans un collège public, une université ou un établissement autochtone de l’Ontario?');
yes('person.isDeafAndStudiesInSignLanguageAbroad', 'Are you Deaf or hard of hearing, and do you study in sign language outside Canada?', 'Êtes-vous sourd ou malentendant, et étudiez-vous en langue des signes à l’étranger?');

topic = 'loans';
yes('person.hasGovernmentStudentLoan', 'Do you have a federal or provincial student loan?', 'Avez-vous un prêt étudiant fédéral ou provincial?');
yes('person.hasFederalStudentLoan', 'Is any of it a Canada Student Loan?', 'Une partie est-elle un prêt d’études canadien?');
yes('person.studentLoanInRepayment', 'Are you repaying it now?', 'Êtes-vous en train de le rembourser?');
yes('person.studentLoanPaymentsUpToDate', 'Are your payments up to date?', 'Vos paiements sont-ils à jour?');
money('person.federalStudentLoanBalance', 'How much of the federal loan do you still owe?', 'Combien devez-vous encore sur le prêt fédéral?');
money('person.studentLoanInterestPaidUnclaimed', 'How much student loan interest have you paid in the last 5 years and not claimed?', 'Combien d’intérêts de prêt étudiant avez-vous payés au cours des 5 dernières années sans les demander?');
yes('person.studentLoanWasRefinancedWithOtherDebt', 'Did you combine the student loan with another loan or refinance it at a bank?', 'Avez-vous regroupé le prêt étudiant avec une autre dette ou l’avez-vous refinancé à la banque?');
add('person.loanForgivenessOccupationGroup', 'choice', 'Do you work in one of these jobs in a small community?', 'Exercez-vous l’un de ces emplois dans une petite collectivité?', [
  ['medical-dental-pharmacy', 'Doctor, dentist or pharmacist', 'Médecin, dentiste ou pharmacien'], ['nursing-teaching-social', 'Nurse, teacher, social worker or similar', 'Infirmier, enseignant, travailleur social ou emploi semblable'],
  ['care-and-early-childhood', 'Personal support worker or early childhood educator', 'Préposé aux bénéficiaires ou éducateur de la petite enfance'], ['none', 'No', 'Non']]);
yes('person.workedInEligibleSmallCommunity', 'Is that community on the list for loan forgiveness?', 'Cette collectivité figure-t-elle sur la liste pour l’exonération de prêt?');
yes('person.completedLoanForgivenessServicePeriod', 'Have you finished a full 12 months of that work?', 'Avez-vous terminé 12 mois complets de ce travail?');
count('person.inPersonServiceHours', 'How many hours did you work there in person in those 12 months?', 'Combien d’heures y avez-vous travaillées en personne pendant ces 12 mois?');
count('person.loanForgivenessServiceYear', 'Which year of this work is it, from 1 to 5?', 'De quelle année de ce travail s’agit-il, de 1 à 5?');
yes('person.isReservistOrSpouseDeployedAbroad', 'Are you a reservist deployed outside Canada, or the partner of one?', 'Êtes-vous un réserviste déployé hors du Canada, ou son conjoint?');
yes('person.onInternationalInternshipUpToOneYear', 'Are you on an international internship of up to one year?', 'Faites-vous un stage international d’un an ou moins?');
yes('person.unableToRepayStudentLoan', 'Are you unable to repay the loan, now and in the future, because of a disability?', 'Êtes-vous incapable de rembourser le prêt, maintenant et à l’avenir, en raison d’un handicap?');
yes('person.receivedScholarship', 'Did you get a scholarship, fellowship or bursary this year?', 'Avez-vous reçu une bourse d’études, de perfectionnement ou d’entretien cette année?');
yes('person.reservistLeftStudiesForOperation', 'Are you a reservist who left full-time studies to serve in an operation?', 'Êtes-vous un réserviste qui a quitté des études à temps plein pour servir dans une opération?');
yes('person.leftFullTimeStudiesWithin6Months', 'Did you leave full-time studies in the last six months?', 'Avez-vous quitté des études à temps plein au cours des six derniers mois?');
yes('person.works30HoursForOwnNewBusinessOrNonProfit', 'Do you work at least 30 hours a week in Ontario for your own new business or a non-profit group?', 'Travaillez-vous au moins 30 heures par semaine en Ontario pour votre propre nouvelle entreprise ou un organisme sans but lucratif?');
yes('person.isOntarioMedicalResident', 'Are you a medical resident in Ontario?', 'Êtes-vous médecin résident en Ontario?');

topic = 'trades';
yes('person.completedApprenticeshipInRedSealTrade', 'Did you complete a registered apprenticeship in a Red Seal trade?', 'Avez-vous terminé un apprentissage enregistré dans un métier désigné Sceau rouge?');
yes('person.redSealCertifiedSinceApril2025', 'Were you certified in that trade on or after April 1, 2025, and within the last 12 months or before November 16, 2026?', 'Avez-vous été certifié dans ce métier le 1er avril 2025 ou après, et au cours des 12 derniers mois ou avant le 16 novembre 2026?');
yes('person.isEmployedTradesperson', 'Do you have a job in the trades?', 'Occupez-vous un emploi dans un métier?');
yes('person.isEmployedInConstructionTrade', 'Is it in construction?', 'Est-ce dans la construction?');
yes('person.isApprenticeInRedSealTrade', 'Are you a registered apprentice in a Red Seal trade?', 'Êtes-vous un apprenti inscrit dans un métier désigné Sceau rouge?');
yes('person.isRegisteredApprenticeMechanic', 'Are you a registered apprentice mechanic?', 'Êtes-vous un apprenti mécanicien inscrit?');
yes('person.inTechnicalTraining', 'Are you in a block of technical training, or about to start one?', 'Suivez-vous une période de formation technique, ou en commencez-vous une bientôt?');
count('person.apprenticeLoanPeriodsFunded', 'For how many training periods have you already had an apprentice loan?', 'Pour combien de périodes de formation avez-vous déjà reçu un prêt aux apprentis?');
money('person.eligibleTradesToolsCost', 'How much did you spend on new tools that your employer requires this year?', 'Combien avez-vous dépensé cette année en outils neufs exigés par votre employeur?');
yes('person.hadTemporaryWorkRelocation', 'Did you stay away from home for a temporary construction job?', 'Avez-vous logé loin de chez vous pour un travail temporaire en construction?');
count('person.relocationKmCloserToWork', 'How many kilometres closer to the job was the place you stayed?', 'De combien de kilomètres ce logement était-il plus près du travail?');
count('person.relocationHoursAway', 'How many hours in a row were you away from home?', 'Pendant combien d’heures de suite étiez-vous loin de chez vous?');
yes('person.relocationCostsReimbursed', 'Did your employer pay you back for those costs?', 'Votre employeur vous a-t-il remboursé ces frais?');
yes('person.hasApprenticeTrainingReferral', 'Did your province refer you to that technical training?', 'Votre province vous a-t-elle dirigé vers cette formation technique?');
yes('person.isRegisteredOntarioApprentice', 'Are you registered as an apprentice with Skilled Trades Ontario?', 'Êtes-vous inscrit comme apprenti auprès de Métiers spécialisés Ontario?');
yes('person.isRegisteredBcApprentice', 'Are you registered as an apprentice with SkilledTradesBC?', 'Êtes-vous inscrit comme apprenti auprès de SkilledTradesBC?');
yes('person.ontarioApprentice12MonthsWithLevel1', 'If so, has it been at least 12 months, and have you finished level one classes or been excused from them?', 'Si oui, est-ce depuis au moins 12 mois, et avez-vous terminé les cours de niveau 1 ou en avez-vous été exempté?');
yes('person.certifiedInNonRedSealTradeWithin180Days', 'In the last 180 days, did you get a certificate in an Ontario trade that is not Red Seal?', 'Au cours des 180 derniers jours, avez-vous obtenu un certificat dans un métier de l’Ontario non désigné Sceau rouge?');

topic = 'work';
yes('person.requiredToPayWorkExpenses', 'Does your job require you to pay your own work costs, such as a home office or vehicle?', 'Votre emploi vous oblige-t-il à payer vos dépenses de travail, comme un bureau à domicile ou un véhicule?');
yes('person.hasSignedT2200', 'Did your employer sign Form T2200, or will they?', 'Votre employeur a-t-il signé le formulaire T2200, ou le fera-t-il?');
yes('person.workExpensesFullyReimbursed', 'Does your employer pay all of those costs back?', 'Votre employeur vous rembourse-t-il toutes ces dépenses?');
money('person.unionOrProfessionalDuesPaid', 'How much do you pay in union or professional dues in a year?', 'Combien payez-vous par année en cotisations syndicales ou professionnelles?');
yes('person.deductsEmploymentExpensesOrDues', 'Will you deduct work costs or dues that included GST or HST?', 'Déduirez-vous des dépenses ou des cotisations qui comprenaient la TPS ou la TVH?');
yes('person.employerIsGstRegistrant', 'Is your employer registered for GST/HST? Most businesses are.', 'Votre employeur est-il inscrit à la TPS/TVH? La plupart des entreprises le sont.');
yes('person.employerIsFinancialInstitution', 'Is your employer a bank, insurer or other financial institution?', 'Votre employeur est-il une banque, un assureur ou une autre institution financière?');
yes('person.isPartnerInGstRegisteredPartnership', 'Are you a partner in a business partnership registered for GST/HST?', 'Êtes-vous associé dans une société de personnes inscrite à la TPS/TVH?');
yes('person.injuredInFederalGovernmentJob', 'Were you hurt, or did you get sick, because of a federal government job?', 'Vous êtes-vous blessé, ou êtes-vous tombé malade, à cause d’un emploi au gouvernement fédéral?');

topic = 'jobs';
yes('person.isTeacherOrEarlyChildhoodEducator', 'Are you a teacher or early childhood educator?', 'Êtes-vous enseignant ou éducateur de la petite enfance?');
yes('person.hasValidTeachingCertificate', 'Do you hold a valid teaching or early childhood certificate?', 'Avez-vous un brevet ou un certificat valide en enseignement ou en petite enfance?');
money('person.unreimbursedTeachingSupplies', 'How much did you spend on classroom supplies and not get back?', 'Combien avez-vous dépensé en fournitures scolaires non remboursées?');
yes('person.worksAsPersonalSupportWorker', 'Do you work as a personal support worker?', 'Travaillez-vous comme préposé aux services de soutien à la personne?');
yes('person.employerIsRegulatedHealthCareEstablishment', 'Is your employer a hospital, care home, home care agency or similar?', 'Votre employeur est-il un hôpital, un foyer de soins, une agence de soins à domicile ou un établissement semblable?');
money('person.pswEarningsOutsideBcNlNt', 'How much do you earn a year as a support worker, outside BC, Newfoundland and Labrador and the Northwest Territories?', 'Combien gagnez-vous par année comme préposé, hors de la Colombie-Britannique, de Terre-Neuve-et-Labrador et des Territoires du Nord-Ouest?');
yes('person.isTransportEmployee', 'Do you drive or work on trucks, trains, buses or planes away from home?', 'Travaillez-vous loin de chez vous dans un camion, un train, un autobus ou un avion?');
yes('person.paysOwnMealsAndLodgingOnTrips', 'Do you pay for your own meals or lodging on those trips?', 'Payez-vous vos repas ou votre hébergement pendant ces voyages?');
yes('person.isClergyOrReligiousOrderMember', 'Are you a member of the clergy, a religious order or a regular minister?', 'Êtes-vous membre du clergé ou d’un ordre religieux, ou ministre du culte régulier?');
yes('person.ministersOrAdministersFullTime', 'Do you serve a congregation, or do full-time religious administration?', 'Desservez-vous une congrégation, ou faites-vous de l’administration religieuse à temps plein?');
yes('person.isVolunteerFirefighter', 'Are you a volunteer firefighter?', 'Êtes-vous pompier volontaire?');
yes('person.isSearchAndRescueVolunteer', 'Are you a search and rescue volunteer?', 'Êtes-vous volontaire en recherche et sauvetage?');
count('person.eligibleVolunteerEmergencyHours', 'How many hours of that volunteering will you do this year?', 'Combien d’heures de ce bénévolat ferez-vous cette année?');
yes('person.claimsEmergencyVolunteerIncomeExemption', 'Will you claim the $1,000 tax exemption on pay for emergency volunteering instead?', 'Demanderez-vous plutôt l’exemption d’impôt de 1 000 $ sur la rémunération de volontaire d’urgence?');
yes('person.paidForEmergencyVolunteering', 'Do you get paid for emergency volunteering?', 'Êtes-vous payé pour votre bénévolat d’urgence?');
yes('person.isNationalTeamAthlete', 'Do you compete or train with a national team?', 'Faites-vous partie d’une équipe nationale ou vous entraînez-vous avec elle?');

topic = 'disability';
yes('person.impairmentRestrictsDailyLifeOver1Year', 'Does a health condition or disability, expected to last a year or more, greatly limit your ability to work, care for yourself or take part in community life?', 'Un problème de santé ou un handicap qui devrait durer un an ou plus limite-t-il beaucoup votre capacité de travailler, de prendre soin de vous ou de participer à la vie communautaire?');
yes('person.hasDisabilityTaxCredit', 'Has CRA approved you for the Disability Tax Credit?', 'L’ARC vous a-t-elle approuvé pour le crédit d’impôt pour personnes handicapées?');
yes('person.hasPhysicalOrMentalImpairment', 'Do you have a physical or mental impairment?', 'Avez-vous une déficience physique ou mentale?');
yes('person.impairmentLasts12MonthsOrMore', 'Has it lasted, or will it last, at least 12 months?', 'Dure-t-elle, ou durera-t-elle, au moins 12 mois?');
yes('person.hasMarkedRestriction', 'Is one basic activity, such as walking, dressing, hearing or remembering, impossible or very slow almost all the time?', 'Une activité de base, comme marcher, s’habiller, entendre ou se souvenir, est-elle impossible ou très lente presque tout le temps?');
yes('person.hasCumulativeSignificantLimitations', 'Are two or more basic activities limited, so that together they affect you as much?', 'Deux activités de base ou plus sont-elles limitées, au point d’avoir ensemble autant d’effet?');
yes('person.receivesLifeSustainingTherapy', 'Do you need life-sustaining therapy, such as insulin or dialysis?', 'Avez-vous besoin de soins thérapeutiques essentiels, comme l’insuline ou la dialyse?');
yes('person.disabilityPreventsAnyRegularWork', 'Does it stop you from doing any job regularly?', 'Vous empêche-t-elle d’occuper régulièrement tout emploi?');
yes('person.disabilityLongTermOrLikelyFatal', 'Is it long-term with no known end, or likely to be fatal?', 'Est-elle de longue durée et indéfinie, ou risque-t-elle d’entraîner le décès?');
yes('person.disabilityPreventsSubstantialWork', 'Does it limit you so much that you cannot work or study enough to support yourself?', 'Vous limite-t-elle au point de ne pas pouvoir travailler ou étudier assez pour subvenir à vos besoins?');
yes('person.disabilityIsLifelong', 'Is it expected to last your whole life?', 'Devrait-elle durer toute votre vie?');
yes('person.hasDisabilityRecognizedForStudentAid', 'Has student aid recognized your disability?', 'L’aide aux étudiants a-t-elle reconnu votre handicap?');
count('person.cppContributionYearsInLast6', 'In how many of the last 6 years did you pay into the CPP or QPP?', 'Pendant combien des 6 dernières années avez-vous cotisé au RPC ou au RRQ?');
count('person.cppContributionYearsTotal', 'For how many years in total have you paid into the CPP or QPP?', 'Pendant combien d’années au total avez-vous cotisé au RPC ou au RRQ?');
yes('person.hasWorkedInQuebec', 'Have you worked in Quebec?', 'Avez-vous travaillé au Québec?');
yes('child.parentReceivesQppDisabilityPension', 'Does a parent of this child receive a disability pension from the Québec Pension Plan (QPP)?', 'Un parent de cet enfant reçoit-il une rente d’invalidité du Régime de rentes du Québec (RRQ)?');
yes('person.hasRdsp', 'Do you have a registered disability savings plan (RDSP)?', 'Avez-vous un régime enregistré d’épargne-invalidité (REEI)?');
money('person.rdspContributionsThisYear', 'How much will go into your RDSP this year?', 'Combien sera versé dans votre REEI cette année?');
money('person.unreimbursedDisabilitySupportExpenses', 'How much do you spend on disability supports, such as an attendant or devices?', 'Combien dépensez-vous en mesures de soutien, comme un préposé ou des appareils?');
yes('person.disabilitySupportsNeededForWorkSchoolOrResearch', 'Do you need those supports to work, study or do research?', 'Avez-vous besoin de ces mesures pour travailler, étudier ou faire de la recherche?');
yes('person.hasPermanentMobilityImpairment', 'Do you have a permanent mobility impairment?', 'Avez-vous une déficience permanente de la mobilité?');
yes('person.hasMobilityAssistanceDog', 'Do you have, or are you getting, a trained dog that helps you move around?', 'Avez-vous, ou aurez-vous bientôt, un chien entraîné qui vous aide à vous déplacer?');
yes('person.needsDailyIncontinenceSupplies', 'Do you need incontinence or tracheostomy supplies every day?', 'Avez-vous besoin chaque jour de fournitures pour l’incontinence ou une trachéotomie?');
yes('person.needsOxygenAtHome', 'Do you need oxygen treatment at home?', 'Avez-vous besoin d’oxygène à la maison?');
yes('person.cannotSafelyUsePublicTransport', 'Does a permanent mobility impairment stop you from using public transit safely?', 'Une déficience permanente de la mobilité vous empêche-t-elle d’utiliser le transport en commun en toute sécurité?');
count('person.gasolineLitresTaxedLast2Years', 'About how many litres of gasoline did you buy in the last 2 years?', 'Environ combien de litres d’essence avez-vous achetés au cours des 2 dernières années?');
yes('person.rolledRetirementSavingsToRdsp', 'Did you move money you received from an RRSP, RRIF or pension into a disability savings plan?', 'Avez-vous transféré dans un REEI une somme reçue d’un REER, d’un FERR ou d’une pension?');
yes('household.paidGstOnAdaptedVehicle', 'Did you buy a vehicle with a wheelchair lift or special driving controls, or have one adapted, in the last 4 years?', 'Avez-vous acheté un véhicule muni d’un dispositif pour fauteuil roulant ou de commandes adaptées, ou en avez-vous fait adapter un, au cours des 4 dernières années?');
yes('person.needsDeviceForPhysicalDisability', 'Do you need equipment or supplies for a physical disability that lasts six months or more? Examples are a hearing aid, wheelchair, insulin pump or oxygen.', 'Avez-vous besoin d’équipement ou de fournitures pour un handicap physique qui dure six mois ou plus? Par exemple, un appareil auditif, un fauteuil roulant, une pompe à insuline ou de l’oxygène.');
yes('person.hasDevelopmentalDisability', 'Do you have a developmental disability?', 'Avez-vous une déficience intellectuelle?');
yes('person.hasLimitedMobilityOrVeryLowVision', 'Does a health condition, even a temporary one, make it very hard for you to walk, or do you have very low vision?', 'Un problème de santé, même temporaire, rend-il la marche très difficile pour vous, ou avez-vous une vision très faible?');
yes('person.receivesCppDisabilityBenefit', 'Do you receive a CPP disability benefit?', 'Recevez-vous une prestation d’invalidité du RPC?');
yes('person.conditionStableAndWantsToWork', 'If you receive a CPP disability benefit, is your condition stable, and do you want help going back to work?', 'Si vous recevez une prestation d’invalidité du RPC, votre état est-il stable, et voulez-vous de l’aide pour retourner au travail?');
yes('person.hasSeriousPermanentVaccineInjury', 'Do you have a serious and permanent injury that may come from a vaccine?', 'Avez-vous des séquelles graves et permanentes qui pourraient provenir d’un vaccin?');
yes('person.vaccinatedInCanadaOutsideQuebecSinceDec2020', 'If a vaccine injured you, did you get it in Canada, outside Quebec, on or after December 8, 2020?', 'Si un vaccin vous a causé des séquelles, l’avez-vous reçu au Canada, hors du Québec, le 8 décembre 2020 ou après?');
yes('person.vaccineClaimWithin3Years', 'Is it less than 3 years since the vaccine, or since the injury became clear?', 'Y a-t-il moins de 3 ans que vous avez reçu le vaccin, ou que les séquelles sont devenues apparentes?');

topic = 'health';
yes('person.paidOrBilledForAmbulance', 'Were you charged for an ambulance?', 'Vous a-t-on facturé un transport en ambulance?');
yes('household.drugCostsAbout4PercentOfIncome', 'Do prescription drugs cost your household about 4% or more of its income after tax?', 'Les médicaments d’ordonnance coûtent-ils à votre ménage environ 4 % ou plus de son revenu après impôt?');
yes('household.insurancePaysAllDrugCosts', 'Does an insurance plan pay for all of your drugs?', 'Un régime d’assurance paie-t-il tous vos médicaments?');
yes('person.receivesProfessionalHomeCare', 'Do you receive professional home care, such as nursing, through the public health system?', 'Recevez-vous des soins professionnels à domicile, comme des soins infirmiers, du réseau public?');
money('family.unreimbursedMedicalExpenses', 'How much did your household pay for medical, dental and drug costs in 12 months and not get back?', 'Combien votre ménage a-t-il payé en 12 mois pour des frais médicaux, dentaires et de médicaments non remboursés?');
yes('person.hasAccessToPrivateDentalInsurance', 'Can you get dental insurance through a job, school, pension or a plan you buy?', 'Avez-vous accès à une assurance dentaire par un emploi, une école, une pension ou un régime que vous achetez?');
yes('person.usesContraceptionOrDiabetesProducts', 'Do you use contraception or diabetes products?', 'Utilisez-vous des contraceptifs ou des produits pour le diabète?');
yes('household.someoneHasCleftOrCraniofacialCondition', 'Does someone in your home have a cleft lip or palate, or another condition of the face or skull?', 'Une personne de votre foyer a-t-elle une fissure labiale ou palatine, ou une autre anomalie du visage ou du crâne?');
yes('household.someoneHasInheritedMetabolicDisease', 'Does someone in your home have an inherited metabolic disease?', 'Une personne de votre foyer a-t-elle une maladie métabolique héréditaire?');
yes('person.needsJawProsthesisWithImplants', 'Do you need a special mouth prosthesis after jaw surgery, for example for cancer or an injury?', 'Avez-vous besoin d’une prothèse spéciale de la bouche après une opération de la mâchoire, par exemple à la suite d’un cancer ou d’une blessure?');
yes('person.paysHospitalChronicCareCopayment', 'Does a hospital charge you, or someone you act for, a daily fee for a long stay?', 'Un hôpital vous facture-t-il, ou facture-t-il à une personne que vous représentez, des frais quotidiens pour un long séjour?');

topic = 'caregiver';
yes('person.supportsPersonWithInfirmity', 'Does a relative depend on you because of a physical or mental impairment?', 'Un proche dépend-il de vous en raison d’une déficience physique ou mentale?');
add('person.relationshipToPersonSupported', 'choice', 'Who is that person to you?', 'Qui est cette personne pour vous?', [
  ['partner', 'My partner', 'Mon conjoint'], ['child', 'My child', 'Mon enfant'], ['grandchild', 'My grandchild', 'Mon petit-enfant'], ['parent', 'My parent', 'Mon parent'], ['grandparent', 'My grandparent', 'Mon grand-parent'],
  ['sibling', 'My brother or sister', 'Mon frère ou ma sœur'], ['aunt-uncle', 'My aunt or uncle', 'Ma tante ou mon oncle'], ['niece-nephew', 'My niece or nephew', 'Ma nièce ou mon neveu'], ['none', 'Someone else', 'Une autre personne']]);
count('person.ageOfPersonSupported', 'How old is that person?', 'Quel âge a cette personne?');
money('person.netIncomeOfPersonSupported', 'What is that person’s net income for the year?', 'Quel est le revenu net de cette personne pour l’année?');
yes('person.personSupportedLivesWithYou', 'Does that person live with you in your home?', 'Cette personne vit-elle avec vous, dans votre logement?');
yes('person.personSupportedLivedInCanadaThisYear', 'Did that person live in Canada this year?', 'Cette personne a-t-elle habité au Canada cette année?');
yes('person.paysChildSupportForPersonSupported', 'Do you pay child support for that person?', 'Versez-vous une pension alimentaire pour cette personne?');
yes('partner.dependsOnPersonDueToInfirmity', 'Does your partner depend on you because of an impairment?', 'Votre conjoint dépend-il de vous en raison d’une déficience?');
yes('person.caresForChildInNeedOfProtection', 'Do you care for a child from your family or community because a children’s aid society says the child needs protection?', 'Prenez-vous soin d’un enfant de votre famille ou de votre communauté parce qu’une société d’aide à l’enfance juge qu’il a besoin de protection?');
yes('person.temporarilyCaresForSomeoneElsesChild', 'Are you caring for someone else’s child for a while?', 'Prenez-vous soin de l’enfant d’une autre personne pendant un certain temps?');

topic = 'retirement';
yes('person.livesInLongTermCare', 'Do you live in a long-term care home?', 'Habitez-vous dans un établissement de soins de longue durée?');
money('household.publicCareHomeCostLastYear', 'How much did you pay last year to live in a public or non-profit long-term care home? Enter 0 if none.', 'Combien avez-vous payé l’an dernier pour habiter un établissement public ou sans but lucratif de soins de longue durée? Inscrivez 0 si rien.');
money('household.privateIncomeLastYear', 'Last year, how much income did you have, not counting Old Age Security and the Guaranteed Income Supplement? Add your partner’s.', 'L’an dernier, quel a été votre revenu, sans compter la Sécurité de la vieillesse et le Supplément de revenu garanti? Ajoutez celui de votre conjoint.');
yes('person.livedInCanada10YearsAndOntarioLastYear', 'Have you lived in Canada for 10 years or more, and in Ontario for the last 12 months or for 20 years since age 18?', 'Habitez-vous au Canada depuis 10 ans ou plus, et en Ontario depuis 12 mois ou pendant 20 ans depuis vos 18 ans?');
money('person.publicTransitFaresPaidInYear', 'How much do you pay in a year for city buses, subways, streetcars or GO Transit?', 'Combien payez-vous par année pour l’autobus, le métro, le tramway ou GO Transit?');
yes('person.alwaysLivedInCanada', 'Have you lived in Canada since you were 18?', 'Habitez-vous au Canada depuis l’âge de 18 ans?');
count('person.yearsInCanadaSince18', 'How many years have you lived in Canada since age 18?', 'Combien d’années avez-vous habité au Canada depuis l’âge de 18 ans?');
yes('person.sponsorshipAgreementActive', 'Did someone sponsor you to come to Canada, and is that sponsorship still active?', 'Une personne vous a-t-elle parrainé pour venir au Canada, et ce parrainage est-il encore en vigueur?');
yes('person.receivesOldAgeSecurity', 'Do you receive the Old Age Security pension?', 'Recevez-vous la pension de la Sécurité de la vieillesse?');
yes('person.receivesGuaranteedIncomeSupplement', 'Do you receive the Guaranteed Income Supplement?', 'Recevez-vous le Supplément de revenu garanti?');
money('person.oasOnNotice', 'How much OAS, GIS or Allowance is in the net income on your notice of assessment? Add lines 11300 and 14600.', 'Combien de SV, de SRG ou d’Allocation y a-t-il dans le revenu net de votre avis de cotisation? Additionnez les lignes 11300 et 14600.');
money('person.workIncomeOnNotice', 'How much work income is in that net income? Add your pay and self-employment income, before tax.', 'Combien de revenu de travail ce revenu net contient-il? Additionnez votre salaire et votre revenu de travail indépendant, avant impôt.');
yes('person.receivesAllowance', 'Do you receive the Allowance (ages 60 to 64)?', 'Recevez-vous l’Allocation (de 60 à 64 ans)?');
count('person.oasMonthsDeferredAfter65', 'How many months after 65 did you start Old Age Security, or will you wait?', 'Combien de mois après 65 ans avez-vous commencé la Sécurité de la vieillesse, ou attendrez-vous?');
yes('person.hasValidCppContribution', 'Have you ever paid into the Canada Pension Plan?', 'Avez-vous déjà cotisé au Régime de pensions du Canada?');
yes('person.receivesCppRetirementPension', 'Do you receive a CPP retirement pension?', 'Recevez-vous une pension de retraite du RPC?');
count('person.monthsReceivingCppRetirementPension', 'For how many months have you received it?', 'Depuis combien de mois la recevez-vous?');
yes('person.contributesToCppWhileReceivingPension', 'Do you still work and pay into the CPP while receiving it?', 'Travaillez-vous et cotisez-vous encore au RPC tout en la recevant?');
yes('person.worksWhileReceivingQppPension', 'Do you work in Quebec while receiving a retirement pension from the QPP or CPP?', 'Travaillez-vous au Québec tout en recevant une rente de retraite du RRQ ou du RPC?');
money('person.cppMonthlyEstimateAt65', 'What does your CPP statement say you would get each month at 65?', 'Selon votre relevé du RPC, combien recevriez-vous par mois à 65 ans?');
count('person.cppStartMonthsBefore65', 'If you start the CPP early, how many months before you turn 65? Enter 0 if not early.', 'Si vous commencez le RPC plus tôt, combien de mois avant vos 65 ans? Inscrivez 0 si ce n’est pas plus tôt.');
count('person.cppStartMonthsAfter65', 'If you start the CPP late, how many months after you turn 65? Enter 0 if not late.', 'Si vous commencez le RPC plus tard, combien de mois après vos 65 ans? Inscrivez 0 si ce n’est pas plus tard.');
yes('person.hasEligiblePensionIncome', 'Do you receive a workplace pension, or RRIF income at 65 or older?', 'Recevez-vous une pension d’employeur, ou un revenu de FERR à 65 ans ou plus?');
money('person.eligiblePensionIncome', 'How much of that pension or RRIF income do you get in a year?', 'Combien recevez-vous par année de cette pension ou de ce FERR?');

yes('person.hadLowEarningsRaisingChildUnder7', 'Were you ever the main caregiver of a child under 7, with low or no earnings at the time? Count children born after 1958.', 'Avez-vous déjà été la principale personne responsable d’un enfant de moins de 7 ans, avec peu ou pas de gains? Comptez les enfants nés après 1958.');
yes('person.familyQualifiedForChildBenefitThen', 'Did you or your partner get Family Allowance then, or qualify for the Canada Child Benefit?', 'Vous ou votre conjoint receviez-vous alors les allocations familiales, ou aviez-vous droit à l’Allocation canadienne pour enfants?');
yes('partner.hasNotAppliedForOwnCppPension', 'Did your partner pay into the CPP but not apply for their own pension yet?', 'Votre conjoint a-t-il cotisé au RPC sans avoir encore demandé sa propre pension?');
yes('person.livedOrWorkedInAnotherCountry', 'Did you, your partner or your parent live or work in another country as an adult?', 'Avez-vous, ou votre conjoint ou parent a-t-il, vécu ou travaillé dans un autre pays à l’âge adulte?');

topic = 'loss';
yes('person.partnerDied', 'Has your spouse or partner died?', 'Votre époux ou conjoint est-il décédé?');
add('person.relationshipToDeceasedAtDeath', 'choice', 'What was your relationship when they died?', 'Quel était votre lien au moment du décès?', [
  ['married', 'Married', 'Mariés'], ['common-law-1-year', 'Common-law for at least 1 year', 'Conjoints de fait depuis au moins 1 an'], ['separated-spouse', 'Married but separated', 'Mariés mais séparés'], ['none', 'Something else', 'Autre']]);
yes('person.deceasedPartnerMetCppContributionRule', 'Did your partner pay into the CPP for at least 3 to 10 years?', 'Votre conjoint a-t-il cotisé au RPC pendant au moins 3 à 10 ans?');
yes('person.deceasedHadCommonLawPartner', 'If you were separated, did they live with a new common-law partner?', 'Si vous étiez séparés, vivait-il avec un nouveau conjoint de fait?');
yes('person.creditSplitApprovedSince2025', 'Was a CPP credit split approved since 2025 after your separation?', 'Un partage des crédits du RPC a-t-il été approuvé depuis 2025 après votre séparation?');
yes('person.isExecutorFuneralPayerOrNextOfKin', 'Are you the executor, the person who paid the funeral, or the next of kin?', 'Êtes-vous l’exécuteur testamentaire, la personne qui a payé les funérailles ou le plus proche parent?');
yes('person.deceasedMetCppContributionRule', 'Did the person who died pay into the CPP for at least 3 to 10 years?', 'La personne décédée a-t-elle cotisé au RPC pendant au moins 3 à 10 ans?');
yes('person.deceasedPaidIntoQpp', 'Did the person who died ever work in Quebec?', 'La personne décédée a-t-elle déjà travaillé au Québec?');
yes('person.deceasedLastLivedInQuebec', 'Did they last live in Quebec?', 'Habitait-elle au Québec au moment du décès?');
yes('person.deceasedDiedIn2025OrLater', 'Did they die in 2025 or later?', 'Est-elle décédée en 2025 ou après?');
yes('person.deceasedReceivedCppOrQppPension', 'Had they ever received a CPP or QPP pension?', 'Avait-elle déjà reçu une pension du RPC ou du RRQ?');
yes('person.deceasedHasEligibleSurvivor', 'Is anyone entitled to a CPP survivor’s pension?', 'Quelqu’un a-t-il droit à une pension de survivant du RPC?');
count('child.cppContributorParents', 'How many of this child’s parents have died, or receive a CPP disability pension, after paying into the CPP?', 'Combien de parents de cet enfant sont décédés, ou reçoivent une pension d’invalidité du RPC, après y avoir cotisé?');
yes('child.parentDiedAfterPayingIntoQpp', 'Has a parent of this child died after working in Quebec?', 'Un parent de cet enfant est-il décédé après avoir travaillé au Québec?');
add('child.studentStatus', 'choice', 'Is this child studying?', 'Cet enfant étudie-t-il?', TIME);
yes('person.childDiedOrMissingFromCrime', 'Did a child under 25 in your care die, or go missing for over a week, because of a probable crime in Canada since September 30, 2018?', 'Un enfant de moins de 25 ans dont vous aviez la charge est-il décédé, ou disparu depuis plus d’une semaine, à la suite d’un crime probable au Canada depuis le 30 septembre 2018?');
yes('person.crimeWithinLast3Years', 'Did that happen within the last 3 years?', 'Est-ce arrivé au cours des 3 dernières années?');
yes('person.legallyResponsibleForThatChild', 'Were you legally responsible for that child?', 'Étiez-vous légalement responsable de cet enfant?');
yes('person.earned5000BeforeIncident', 'Did you earn at least $5,000 in the calendar year before, or in the 52 weeks before?', 'Avez-vous gagné au moins 5 000 $ au cours de l’année civile précédente, ou des 52 semaines précédentes?');
yes('person.offWorkOrAtMostHalfTimeSinceIncident', 'Are you off work, or working no more than half your usual week and 20 hours?', 'Êtes-vous en congé, ou travaillez-vous au plus la moitié de votre semaine habituelle et 20 heures?');
yes('person.receivesEiOrParentalInsurance', 'Do you receive Employment Insurance or Quebec parental insurance now?', 'Recevez-vous actuellement de l’assurance-emploi ou de l’assurance parentale du Québec?');

topic = 'military';
add('person.veteranStatus', 'choice', 'Which describes you?', 'Qu’est-ce qui vous décrit?', [
  ['caf-member', 'Serving in the Canadian Armed Forces', 'Militaire actif des Forces armées canadiennes'], ['caf-veteran', 'Veteran of the Canadian Armed Forces', 'Vétéran des Forces armées canadiennes'], ['ww2-korea-veteran', 'Veteran of the Second World War or Korea', 'Ancien combattant de la Seconde Guerre mondiale ou de la Corée'],
  ['ww2-civilian', 'Civilian with recognized war service', 'Civil ayant un service de guerre reconnu'], ['allied-veteran', 'Allied Veteran', 'Ancien combattant allié'], ['rcmp-member', 'Serving in the RCMP', 'Membre actif de la GRC'], ['rcmp-veteran', 'Retired from the RCMP', 'Retraité de la GRC'], ['none', 'Family member, or none of these', 'Membre de la famille, ou aucune de ces réponses']]);
yes('person.hasServiceRelatedCondition', 'Do you have an injury or illness related to your service?', 'Avez-vous une blessure ou une maladie liée à votre service?');
yes('person.hasDiagnosedCondition', 'Has a doctor diagnosed it?', 'Un médecin l’a-t-il diagnostiquée?');
yes('person.appliedForDisabilityBeforeApril2006', 'Did you apply for a disability benefit for it before April 1, 2006?', 'Avez-vous demandé une prestation d’invalidité pour cette affection avant le 1er avril 2006?');
count('person.serviceDisabilityPercentPaid', 'What disability percentage is on your Veterans Affairs decision letter? Leave blank if you have none.', 'Quel pourcentage d’invalidité figure dans votre lettre de décision d’Anciens Combattants? Laissez vide si vous n’en avez pas.');
yes('person.receivesVeteransDisabilityBenefit', 'Do you receive a disability benefit from Veterans Affairs?', 'Recevez-vous une prestation d’invalidité d’Anciens Combattants?');
yes('person.receivesDisabilityAwardOrCompensation', 'Is it a disability award or Pain and Suffering Compensation?', 'S’agit-il d’une indemnité d’invalidité ou d’une indemnité pour douleur et souffrance?');
yes('person.hasVeteransDisabilityPension', 'Is it a disability pension?', 'S’agit-il d’une pension d’invalidité?');
count('person.veteransDisabilityPensionPercent', 'What percentage is that pension?', 'Quel est le pourcentage de cette pension?');
count('person.veteransCombinedDisabilityPercent', 'What do all your Veterans Affairs disability percentages add up to?', 'Quel est le total de vos pourcentages d’invalidité d’Anciens Combattants?');
yes('person.serviceConditionSevereAndPermanent', 'Is your service-related condition severe and permanent?', 'Votre affection liée au service est-elle grave et permanente?');
yes('person.serviceConditionBarrierToCivilianLife', 'Does it make it hard to build a life after the military?', 'Nuit-elle à votre réinsertion dans la vie civile?');
yes('person.hasExceptionalIncapacityFromServiceCondition', 'Has it left you with an exceptional level of incapacity?', 'Vous a-t-elle laissé une incapacité exceptionnelle?');
yes('person.receivesExceptionalIncapacityAllowance', 'Do you receive the Exceptional Incapacity Allowance?', 'Recevez-vous l’allocation d’incapacité exceptionnelle?');
yes('person.serviceConditionWearsOutOrNeedsSpecialClothing', 'Does it wear out your clothes or require special clothing?', 'Use-t-elle vos vêtements ou exige-t-elle des vêtements spéciaux?');
yes('person.isTotallyDisabled', 'Are you totally disabled?', 'Êtes-vous totalement invalide?');
yes('person.needsHelpWithDailyActivities', 'Do you need help every day with eating, washing, dressing or moving?', 'Avez-vous besoin d’aide chaque jour pour manger, vous laver, vous habiller ou vous déplacer?');
yes('person.needsOngoingCareForServiceCondition', 'Do you need ongoing care because of your service-related condition?', 'Avez-vous besoin de soins continus en raison de votre affection liée au service?');
yes('person.hasUnpaidAdultCaregiver', 'Does an unpaid adult give you most of that care?', 'Un adulte non rémunéré vous donne-t-il la plupart de ces soins?');
yes('person.livesInCareFacility', 'Do you live in a nursing home or care facility?', 'Habitez-vous un foyer de soins ou un établissement?');
yes('person.severeServiceInjuryFromSingleIncidentSinceApril2006', 'Since April 1, 2006, were you severely injured in one sudden incident during service?', 'Depuis le 1er avril 2006, avez-vous été gravement blessé lors d’un incident soudain pendant votre service?');
yes('person.injuryMetCriticalImpairmentCriteria', 'Did it cause an amputation, 5 or more days in intensive care, or weeks of paralysis, blindness or full-time help?', 'A-t-elle causé une amputation, au moins 5 jours aux soins intensifs, ou des semaines de paralysie, de cécité ou d’aide constante?');
yes('person.serviceHealthProblemLimitsHomeWorkOrCommunity', 'Does a health problem from service limit you at home, at work or in the community?', 'Un problème de santé lié au service vous limite-t-il à la maison, au travail ou dans la collectivité?');
yes('person.inVeteransRehabilitationProgram', 'Are you in the Veterans rehabilitation program?', 'Participez-vous au programme de réadaptation pour vétérans?');
yes('person.hasDiminishedEarningCapacity', 'Has Veterans Affairs decided that you have a diminished earning capacity?', 'Anciens Combattants a-t-il reconnu une diminution de votre capacité de gain?');
yes('person.incomeReplacementEndedWithin6Months', 'Did your Income Replacement Benefit end in the last 6 months?', 'Votre prestation de remplacement du revenu a-t-elle pris fin au cours des 6 derniers mois?');
yes('person.lookingForWorkOrInCareerTransition', 'Are you looking for work or in Career Transition Services?', 'Cherchez-vous un emploi ou participez-vous aux services de transition de carrière?');
yes('household.incomeBelowVeteransSupportLevel', 'Is your household’s monthly income low, about $2,100 for one person or $3,200 for a couple?', 'Le revenu mensuel de votre ménage est-il faible, soit environ 2 100 $ pour une personne ou 3 200 $ pour un couple?');
yes('person.receivesCanadianForcesIncomeSupport', 'Do you receive Canadian Forces Income Support?', 'Recevez-vous le soutien du revenu des Forces canadiennes?');
yes('person.receivesWarVeteransAllowance', 'Do you receive the War Veterans Allowance?', 'Recevez-vous l’allocation aux anciens combattants?');
yes('person.alliedVeteranMeetsCanadaResidence', 'As an Allied Veteran, did you live in Canada before enlisting, or for 10 years?', 'Comme ancien combattant allié, avez-vous habité au Canada avant l’enrôlement, ou pendant 10 ans?');
yes('person.survivorOfWarVeteran', 'Are you the surviving partner of a war Veteran?', 'Êtes-vous le conjoint survivant d’un ancien combattant?');
yes('person.deceasedVeteranEligibleForPensionOrAllowance', 'Did that Veteran have, or qualify for, a disability pension or the War Veterans Allowance?', 'Cet ancien combattant avait-il, ou aurait-il pu avoir, une pension d’invalidité ou l’allocation aux anciens combattants?');
yes('person.deceasedVeteranReceivedVip', 'Did that Veteran receive the Veterans Independence Program?', 'Cet ancien combattant recevait-il le Programme pour l’autonomie des anciens combattants?');
yes('person.wasUnpaidCaregiverOneYearAtDeath', 'Were you their main unpaid caregiver for at least a year?', 'Étiez-vous son principal aidant non rémunéré depuis au moins un an?');
yes('person.wasUnpaidCaregiverOfVipVeteran', 'Were you the main unpaid caregiver of a Veteran in that program who died or moved to long-term care?', 'Étiez-vous le principal aidant non rémunéré d’un vétéran de ce programme décédé ou admis en soins de longue durée?');
yes('person.livedWithVeteranOneYearBeforeDeathOrCare', 'Did you live with them for at least a year before that?', 'Habitiez-vous avec lui depuis au moins un an avant cela?');
yes('person.needsHousekeepingOrGroundsHelpForHealth', 'Do you need help with housework or yard work because of your health?', 'Avez-vous besoin d’aide pour l’entretien ménager ou du terrain en raison de votre santé?');
yes('person.needsHomeCareServices', 'Do you need help to keep living at home?', 'Avez-vous besoin d’aide pour continuer à vivre chez vous?');
yes('person.eligibleForVeteransContractBedButNoneAvailable', 'Do you qualify for a Veterans long-term care bed, but none is free?', 'Avez-vous droit à un lit de soins de longue durée pour anciens combattants, mais aucun n’est libre?');
yes('person.receivesVeteransIndependenceProgram', 'Do you receive the Veterans Independence Program?', 'Recevez-vous le Programme pour l’autonomie des anciens combattants?');
yes('person.receivesVeteransLongTermCare', 'Does Veterans Affairs help pay for your long-term care?', 'Anciens Combattants aide-t-il à payer vos soins de longue durée?');
yes('person.receivesVeteransMentalHealthBenefits', 'Do you receive Veterans mental health benefits?', 'Recevez-vous des avantages pour soins de santé mentale d’Anciens Combattants?');
yes('person.honourablyReleasedSinceApril2006OrSupplementaryReserve', 'Were you honourably released on or after April 1, 2006, or are you in the Supplementary Reserve?', 'Avez-vous été libéré honorablement depuis le 1er avril 2006, ou êtes-vous dans la Réserve supplémentaire?');
count('person.paidDaysOfService', 'For how many paid days did you serve? Six years is 2,191 days.', 'Combien de jours rémunérés avez-vous servi? Six ans équivalent à 2 191 jours.');
yes('person.withinEducationBenefitTimeLimit', 'Is it less than 10 years since your release, or were you released from April 2006 to March 2018?', 'Avez-vous été libéré il y a moins de 10 ans, ou entre avril 2006 et mars 2018?');
yes('person.partnerOfVeteran', 'Are you the partner of a Veteran?', 'Êtes-vous le conjoint d’un vétéran?');
yes('person.hasFinancialEmergency', 'Do you have a financial emergency that affects food, shelter, health or safety?', 'Vivez-vous une urgence financière qui touche la nourriture, le logement, la santé ou la sécurité?');
yes('person.livedInCanada183DaysLastFiscalYear', 'Were you in Canada for at least 183 days from last April to March?', 'Avez-vous été au Canada pendant au moins 183 jours d’avril à mars derniers?');
yes('person.capturedOrEvadedBeforeApril2006', 'Were you a prisoner of war, or did you evade capture, before April 1, 2006?', 'Avez-vous été prisonnier de guerre, ou avez-vous échappé à la capture, avant le 1er avril 2006?');
yes('person.detainedOrEvadedSinceApril2006', 'Were you detained by an enemy or terrorist group since April 1, 2006?', 'Avez-vous été détenu par un ennemi ou un groupe terroriste depuis le 1er avril 2006?');
count('person.daysCapturedOrEvading', 'For how many days?', 'Pendant combien de jours?');
yes('person.receivesPrisonerOfWarCompensation', 'Do you receive Prisoner of War Compensation?', 'Recevez-vous l’indemnité de prisonnier de guerre?');
yes('person.deployedOnInternationalMission', 'Were you deployed outside Canada on an international mission this year?', 'Avez-vous été déployé hors du Canada en mission internationale cette année?');
add('person.relationshipToDeceasedMilitary', 'choice', 'Has a member or Veteran in your family died? Who were you to them?', 'Un militaire ou un vétéran de votre famille est-il décédé? Quel était votre lien?', [
  ['partner', 'Spouse or partner', 'Époux ou conjoint'], ['child', 'Child', 'Enfant'], ['none', 'No, or another link', 'Non, ou un autre lien']]);
yes('person.militaryMemberDiedFromServiceWithin30Days', 'Did they die in service, from a service injury or illness, within 30 days of it?', 'Est-il décédé en service, d’une blessure ou maladie liée au service, dans les 30 jours?');
yes('person.deceasedMilitaryDiedFromService', 'Was the death a result of military service?', 'Le décès résulte-t-il du service militaire?');
yes('person.deceasedMilitaryDiedBefore65FromService', 'Did they die before 65 because of their service?', 'Est-il décédé avant 65 ans en raison de son service?');
yes('person.deceasedMilitaryReceivedIncomeReplacement', 'Did they receive the Income Replacement Benefit?', 'Recevait-il la prestation de remplacement du revenu?');
yes('person.deceasedMilitaryReceivedIncomeSupport', 'Did they receive Canadian Forces Income Support?', 'Recevait-il le soutien du revenu des Forces canadiennes?');
yes('person.survivorEarningsLossBenefitEnded', 'Did you receive the survivor Earnings Loss Benefit, and has it ended?', 'Receviez-vous l’allocation pour perte de revenus de survivant, et a-t-elle pris fin?');
count('person.deceasedPartnerDisabilityPensionPercent', 'What disability pension percentage did your late partner have? Enter 0 if none.', 'Quel pourcentage de pension d’invalidité votre conjoint décédé avait-il? Inscrivez 0 s’il n’en avait pas.');
count('person.deceasedParentDisabilityPercent', 'What disability percentage did your late parent have with Veterans Affairs? Enter 0 if none.', 'Quel pourcentage d’invalidité votre parent décédé avait-il chez Anciens Combattants? Inscrivez 0 s’il n’en avait pas.');
yes('person.startedFullTimePostSecondaryBefore25', 'Did you start full-time college, university or trades school before 25?', 'Avez-vous commencé des études postsecondaires à temps plein avant 25 ans?');
yes('person.arrangingFuneralOfEligibleVeteran', 'Are you arranging or paying for a Veteran’s funeral, or did you in the last year?', 'Organisez-vous ou payez-vous les funérailles d’un vétéran, ou l’avez-vous fait au cours de la dernière année?');
yes('person.deceasedVeteranDiedFromServiceDisability', 'Did that Veteran die from a disability related to service?', 'Ce vétéran est-il décédé d’une invalidité liée au service?');
yes('person.deceasedVeteranEstateCannotCoverFuneral', 'Is there too little money in the estate to pay for the funeral?', 'La succession a-t-elle trop peu d’argent pour payer les funérailles?');
yes('person.experiencedMilitarySexualMisconduct', 'Did you experience sexual misconduct connected to the military or National Defence? You can skip this. Free, confidential legal help exists.', 'Avez-vous subi une inconduite sexuelle liée à l’armée ou à la Défense nationale? Vous pouvez passer cette question. Une aide juridique gratuite et confidentielle existe.');
yes('person.completedMilitaryBasicTraining', 'Did you complete basic training?', 'Avez-vous terminé l’instruction de base?');
yes('person.releasedFromMilitarySinceApril2006', 'If you left the military, was it on or after April 1, 2006?', 'Si vous avez quitté les forces, était-ce le 1er avril 2006 ou après?');
yes('person.appliedForMentalHealthDisabilityBenefits', 'Have you applied to Veterans Affairs for disability benefits for anxiety, depression or trauma?', 'Avez-vous demandé à Anciens Combattants des prestations d’invalidité pour l’anxiété, la dépression ou un traumatisme?');
yes('person.notCoveredByMilitaryHealthPlan', 'Are you outside the military health plan, as a former member or a part-time reservist?', 'Êtes-vous hors du régime de santé militaire, à titre d’ancien militaire ou de réserviste à temps partiel?');
yes('person.isIllOrInjuredServingMember', 'If you still serve, are you ill or injured?', 'Si vous êtes en service, êtes-vous malade ou blessé?');

topic = 'home';
yes('person.hasAgreementToBuyOrBuildHome', 'Do you have a signed agreement to buy or build a home?', 'Avez-vous une entente signée pour acheter ou construire une habitation?');
yes('person.boughtQualifyingHomeInCanadaThisYear', 'Did you buy or build a home in Canada this year?', 'Avez-vous acheté ou construit une habitation au Canada cette année?');
yes('person.willLiveInHomeWithinOneYear', 'Will you live there within a year?', 'Y habiterez-vous d’ici un an?');
yes('household.livedInOwnedHomeThisYearOrPast4Years', 'In the year you bought or the four years before, did you live in another home that you or your partner owned?', 'L’année de l’achat ou les quatre précédentes, avez-vous habité un autre logement dont vous ou votre conjoint étiez propriétaire?');
yes('person.homeIsForPersonWithDisabilityTaxCredit', 'Is the home for someone with the Disability Tax Credit?', 'L’habitation est-elle pour une personne ayant droit au crédit d’impôt pour personnes handicapées?');
yes('person.buyingHomeForDisabledPerson', 'Are you buying the home for a relative with a disability?', 'Achetez-vous l’habitation pour un proche handicapé?');
yes('household.boughtOrBuiltNewHome', 'Is it a newly built home, or one that was gutted and rebuilt?', 'S’agit-il d’une habitation neuve, ou presque entièrement rénovée?');
yes('household.newHomeIsPrimaryResidence', 'Will it be your main home?', 'Sera-t-elle votre résidence principale?');
yes('household.buyingNewHomeFromBuilder', 'Are you buying a newly built house from a builder?', 'Achetez-vous une maison neuve d’un constructeur?');
yes('household.newHomeAgreementWithinRebateDates', 'Did you sign with the builder, or start building, on or after March 20, 2025?', 'Avez-vous signé avec le constructeur, ou commencé la construction, le 20 mars 2025 ou après?');
money('household.newHomePrice', 'What is the price of the new home before GST/HST?', 'Quel est le prix de l’habitation neuve avant la TPS/TVH?');
money('household.gstPaidOnNewHome', 'How much GST, or federal part of the HST, do you pay on it?', 'Combien payez-vous en TPS, ou en partie fédérale de la TVH?');
yes('person.usedFirstTimeBuyerGstRebateBefore', 'Have you or your partner had the first-time buyers’ GST/HST rebate before?', 'Vous ou votre conjoint avez-vous déjà reçu le remboursement de la TPS/TVH pour acheteurs d’une première habitation?');
yes('person.owesHomeBuyersPlanBalance', 'Do you still owe money to your RRSP from an earlier Home Buyers’ Plan?', 'Devez-vous encore de l’argent à votre REER pour un Régime d’accession à la propriété antérieur?');
yes('household.hasCmhcInsuredMortgage', 'Did you pay for CMHC mortgage insurance?', 'Avez-vous payé une assurance prêt hypothécaire de la SCHL?');
yes('household.energyEfficientNewOrRenovatedHome', 'Is it a new energy-efficient home, or did you make energy renovations after you bought it?', 'Est-ce une habitation neuve écoénergétique, ou avez-vous fait des rénovations écoénergétiques après l’achat?');
yes('household.boughtHomeInLast18Months', 'Did you buy a home, new or resale, in the last 18 months?', 'Avez-vous acheté une habitation, neuve ou existante, au cours des 18 derniers mois?');
yes('person.everOwnedHomeAnywhere', 'Have you ever owned a home, or part of one, anywhere in the world?', 'Avez-vous déjà été propriétaire d’une habitation, même en partie, où que ce soit dans le monde?');
yes('person.partnerOwnedHomeWhileTogether', 'Has your partner owned a home while you were together?', 'Votre conjoint a-t-il été propriétaire d’une habitation pendant votre union?');
yes('person.willLiveInHomeWithin9Months', 'Did you, or will you, move in within nine months of buying?', 'Avez-vous emménagé, ou emménagerez-vous, dans les neuf mois suivant l’achat?');
yes('household.homeTransferredInFamily', 'Is a home or cottage passing to you from a close relative, as a gift, a sale or an inheritance?', 'Une habitation ou un chalet vous est-il transmis par un proche parent, par don, vente ou succession?');
yes('household.newHomeContractApril2026ToMarch2027', 'Did you sign with the builder, or start building, between April 1, 2026 and March 31, 2027?', 'Avez-vous signé avec le constructeur, ou commencé la construction, entre le 1er avril 2026 et le 31 mars 2027?');
yes('household.paidNonResidentSpeculationTax', 'Did you pay Ontario’s Non-Resident Speculation Tax when you bought your home?', 'Avez-vous payé l’impôt sur la spéculation pour les non-résidents de l’Ontario à l’achat de votre habitation?');
yes('person.becamePermanentResidentWithin4YearsOfPurchase', 'Did you become a permanent resident within four years of that purchase?', 'Êtes-vous devenu résident permanent dans les quatre ans suivant cet achat?');

topic = 'renovation';
money('person.homeAccessibilityExpenses', 'How much are you spending to make a home safer or easier to use?', 'Combien dépensez-vous pour rendre une habitation plus sûre ou plus accessible?');
yes('household.renovationForPersonAged65OrWithDisabilityCredit', 'Is it for someone 65 or older, or with the Disability Tax Credit?', 'Est-ce pour une personne de 65 ans ou plus, ou ayant droit au crédit d’impôt pour personnes handicapées?');
yes('household.homeOwnedAndLivedInByEligiblePerson', 'Does that person live there, and is it owned by them or the relative they live with?', 'Cette personne y habite-t-elle, et l’habitation appartient-elle à elle ou au proche avec qui elle vit?');
money('person.secondaryUnitRenovationExpenses', 'How much are you spending to add a separate living unit for a relative?', 'Combien dépensez-vous pour ajouter un logement distinct pour un proche?');
yes('household.secondaryUnitCompletedThisYear', 'Was that unit finished this year?', 'Ce logement a-t-il été terminé cette année?');
yes('household.secondaryUnitForPersonAged65OrAdultWithDisabilityCredit', 'Is the unit for someone 65 or older, or an adult with the Disability Tax Credit?', 'Ce logement est-il pour une personne de 65 ans ou plus, ou un adulte ayant droit au crédit d’impôt pour personnes handicapées?');
yes('person.isQualifyingPersonOrAdultRelative', 'Are you that person, or their adult relative who owns or lives in the home?', 'Êtes-vous cette personne, ou un proche adulte qui possède ou habite l’habitation?');
yes('household.multigenerationalCreditClaimedBeforeForSamePerson', 'Has this credit been claimed for that person before?', 'Ce crédit a-t-il déjà été demandé pour cette personne?');
yes('household.ownedHomeAdaptedToAvoidCareHome', 'Do you own a home that was built or changed so that a person 65 or older, or with a disability, can live there and not in a care home?', 'Possédez-vous une habitation construite ou modifiée pour qu’une personne de 65 ans ou plus, ou handicapée, y vive plutôt que dans un établissement de soins?');
yes('household.wantsEnergyRetrofit', 'Do you want better insulation, a heat pump or other energy work at home?', 'Voulez-vous une meilleure isolation, une thermopompe ou d’autres travaux écoénergétiques chez vous?');
yes('household.wantsFloodProtection', 'Do you want to protect your home from flooding, for example with a sump pump or backwater valve?', 'Voulez-vous protéger votre habitation contre les inondations, par exemple avec une pompe ou un clapet antiretour?');
yes('household.heatsWithNaturalGas', 'Do you heat your home with natural gas?', 'Chauffez-vous votre habitation au gaz naturel?');
yes('household.needsHomeOrVehicleChangesForMobility', 'Does someone in your home need changes to the home or vehicle because of limited mobility?', 'Une personne de votre foyer a-t-elle besoin de modifications à l’habitation ou au véhicule en raison d’une mobilité réduite?');

topic = 'moving';
yes('person.newHomeAtLeast40KmCloserToWorkOrSchool', 'Is your new home at least 40 km closer to your work or school?', 'Votre nouvelle résidence est-elle au moins 40 km plus près de votre travail ou de votre école?');
yes('person.movedForWorkOrBusiness', 'Did you move to work or run a business there?', 'Avez-vous déménagé pour y travailler ou exploiter une entreprise?');
yes('person.movedForFullTimePostSecondaryStudy', 'Did you move to study full-time?', 'Avez-vous déménagé pour étudier à temps plein?');
yes('person.hasTaxableScholarshipOrGrant', 'Do you have a taxable scholarship or research grant?', 'Avez-vous une bourse ou une subvention de recherche imposable?');

topic = 'saving';
money('person.registeredPensionPlanContributions', 'How much do you pay into a pension plan at work in a year?', 'Combien versez-vous par année dans un régime de pension au travail?');
money('person.taxableCanadianDividends', 'How much do you receive in a year in dividends from Canadian companies, outside registered plans?', 'Combien recevez-vous par année en dividendes de sociétés canadiennes, hors régimes enregistrés?');
money('person.foreignIncomeTaxPaid', 'How much income tax do you pay in a year to another country?', 'Combien d’impôt sur le revenu payez-vous par année à un autre pays?');
yes('person.hasSecurityOptionDeduction', 'Did you use employee stock options this year?', 'Avez-vous exercé des options d’achat d’actions de votre employeur cette année?');
money('person.rrspDeductionLimit', 'What is your RRSP deduction limit? It is on your notice of assessment.', 'Quel est votre maximum déductible au titre des REER? Il figure sur votre avis de cotisation.');
yes('person.hasRrspSavings', 'Do you have money in an RRSP?', 'Avez-vous de l’argent dans un REER?');
yes('couple.memberInFullTimeQualifyingProgram', 'Are you or your partner in full-time studies, or about to start?', 'Vous ou votre conjoint étudiez-vous à temps plein, ou commencez-vous bientôt?');
money('person.investmentCarryingChargesPaid', 'How much did you pay in investment fees or interest, outside registered plans?', 'Combien avez-vous payé en frais de placement ou en intérêts, hors régimes enregistrés?');
money('person.eligibleDonations', 'How much did you and your partner give to registered charities?', 'Combien vous et votre conjoint avez-vous donné à des organismes de bienfaisance enregistrés?');
money('person.ontarioPoliticalContributions', 'How much did you give this year to Ontario parties, riding associations or candidates? Leave out federal and city politics.', 'Combien avez-vous donné cette année à des partis, associations de circonscription ou candidats de l’Ontario? Ne comptez pas la politique fédérale ni municipale.');
money('person.bcPoliticalContributions', 'How much did you give this year to B.C. parties, constituency associations or candidates for the Legislature? Leave out federal and city politics.', 'Combien avez-vous donné cette année à des partis, associations de circonscription ou candidats à l’Assemblée législative de la Colombie-Britannique? Excluez la politique fédérale et municipale.');
money('person.ontarioFlowThroughExpenses', 'How much in Ontario mining exploration expenses is on your T101 or T5013 slips?', 'Quel montant de frais d’exploration minière en Ontario figure sur vos feuillets T101 ou T5013?');
money('person.federalPoliticalContributions', 'How much did you give to federal parties or candidates?', 'Combien avez-vous donné à des partis ou candidats fédéraux?');
yes('person.canJoinPooledPensionPlan', 'Does your employer offer a pooled registered pension plan, or can you join one as a self-employed person?', 'Votre employeur offre-t-il un régime de pension agréé collectif, ou pouvez-vous y adhérer comme travailleur indépendant?');

topic = 'support';
add('person.endedRelationshipType', 'choice', 'Which describes the relationship that ended?', 'Quelle situation décrit la relation qui a pris fin?', [
  ['divorced', 'Married, now divorced or annulled', 'Mariage terminé par un divorce ou une annulation'], ['separated-married', 'Married, now separated', 'Mariés, maintenant séparés'], ['common-law', 'Common-law, now separated', 'Conjoints de fait, maintenant séparés']]);
yes('person.relationshipEndedAfter1986', 'Did it end in 1987 or later?', 'A-t-elle pris fin en 1987 ou après?');
yes('person.livedWithFormerPartner12Months', 'Had you lived together for at least 12 months in a row?', 'Aviez-vous vécu ensemble pendant au moins 12 mois consécutifs?');
yes('person.livedApart12Months', 'Have you now lived apart for at least 12 months in a row?', 'Vivez-vous séparément depuis au moins 12 mois consécutifs?');
yes('person.commonLawEndedWithin48Months', 'If you were common-law, did you separate within the last 48 months?', 'Si vous étiez conjoints de fait, vous êtes-vous séparés au cours des 48 derniers mois?');
money('person.deductibleSpousalSupportPaid', 'How much support do you pay in a year for a former partner, not counting child support?', 'Combien versez-vous par année en pension à un ex-conjoint, sans compter la pension pour enfants?');
yes('person.supportUnderCourtOrderOrWrittenAgreement', 'Is it under a court order or written agreement?', 'Est-ce en vertu d’une ordonnance ou d’un accord écrit?');
yes('person.paysChildSupportForEligibleDependant', 'Do you pay child support for a child who lives with you?', 'Versez-vous une pension pour un enfant qui vit avec vous?');
yes('household.someoneElseClaimsEligibleDependant', 'Does someone else claim the eligible dependant amount for your child or household?', 'Quelqu’un d’autre demande-t-il le montant pour une personne à charge admissible pour votre enfant ou votre ménage?');
yes('household.homeTransferredBetweenPartnersOnSeparation', 'Is a home moving from one of you to the other under a separation agreement or court order?', 'Une habitation passe-t-elle de l’un à l’autre en vertu d’un accord de séparation ou d’une ordonnance?');
yes('person.goingToCivilOrFamilyCourt', 'Are you, or will you be, in a family, civil or small claims court case?', 'Êtes-vous, ou serez-vous, partie à une affaire familiale, civile ou de petites créances?');

topic = 'north';
yes('person.livesInPrescribedNorthernOrIntermediateZone', 'Is your community on CRA’s list of northern or intermediate zones?', 'Votre localité figure-t-elle dans la liste des zones nordiques ou intermédiaires de l’ARC?');
yes('person.fliesWithinQuebecForPersonalTravel', 'Do you plan to fly within Quebec for a personal trip?', 'Prévoyez-vous un voyage personnel en avion à l’intérieur du Québec?');
yes('person.travelsForHealthCareInQuebec', 'Do you travel far, or often, to a hospital or clinic in Quebec?', 'Vous déplacez-vous loin, ou souvent, vers un hôpital ou une clinique au Québec?');
count('person.monthsInPrescribedZone', 'For how many months in a row have you lived there?', 'Depuis combien de mois consécutifs y habitez-vous?');
yes('household.paysProvincialLandTax', 'Is your home outside any city or town, so that you pay Provincial Land Tax to Ontario?', 'Votre résidence est-elle hors de toute municipalité, de sorte que vous payez l’impôt foncier provincial à l’Ontario?');
yes('person.travelled100KmForSpecialistCare', 'In the last 12 months, did you travel 100 km or more one way to see a medical specialist?', 'Au cours des 12 derniers mois, avez-vous parcouru 100 km ou plus (aller) pour voir un médecin spécialiste?');

topic = 'fishing';
yes('person.isSelfEmployedFisher', 'Are you a self-employed fisher?', 'Êtes-vous un pêcheur à votre compte?');
money('person.fishingEarningsInQualifyingPeriod', 'How much did you earn from fishing in the last 31 weeks?', 'Combien avez-vous gagné de la pêche au cours des 31 dernières semaines?');
yes('person.fishingEarningsMeetRegionalMinimum', 'Is that at least the minimum for your region? Service Canada lists it.', 'Est-ce au moins le minimum de votre région? Service Canada le publie.');
money('person.fishingWeeklyInsurableEarnings', 'What would your average insured weekly fishing earnings be?', 'Quelle serait votre rémunération hebdomadaire assurable moyenne tirée de la pêche?');

topic = 'car';
yes('household.buyingOrLeasingElectricVehicle', 'Are you buying or leasing an electric car, SUV or light truck?', 'Achetez-vous ou louez-vous une voiture, un VUS ou une camionnette électrique?');
yes('household.electricVehicleMadeInCanada', 'Is it made in Canada?', 'Est-il fabriqué au Canada?');
yes('household.electricVehicleFromFreeTradeCountry', 'If not, is it made in a country that has a free-trade agreement with Canada? The dealer can tell you.', 'Sinon, est-il fabriqué dans un pays qui a un accord de libre-échange avec le Canada? Le concessionnaire peut vous le dire.');
yes('household.electricVehiclePriceAtMost50000', 'Is the final price $50,000 or less?', 'Le prix final est-il de 50 000 $ ou moins?');
yes('household.buyingUsedElectricVehicleFromDealer', 'Are you buying a used fully electric vehicle from a dealer in Quebec?', 'Achetez-vous un véhicule d’occasion entièrement électrique d’un concessionnaire du Québec?');
yes('household.installingElectricVehicleCharger', 'Are you putting in a home charging station for an electric vehicle?', 'Installez-vous une borne de recharge à domicile pour un véhicule électrique?');
yes('household.livesInBuildingWithThreeOrMoreHomes', 'Do you live in a building with three or more homes?', 'Habitez-vous un immeuble de trois logements ou plus?');
yes('household.usedVehicleGiftInFamily', 'Is a used vehicle being given, not sold, between close family members?', 'Un véhicule d’occasion est-il donné, et non vendu, entre proches parents?');

topic = 'land';
money('person.farmProductsDonatedToFoodPrograms', 'If you or your partner farm, what was the value of the food you gave to food banks or school meal programs?', 'Si vous ou votre conjoint êtes agriculteurs, quelle était la valeur des aliments donnés à des banques alimentaires ou à des programmes de repas scolaires?');
yes('household.ownsFarmlandUsedByRegisteredFarm', 'Do you own farmland used by a farm business that has a Farm Business Registration number?', 'Possédez-vous une terre agricole utilisée par une entreprise agricole qui a un numéro d’inscription?');
yes('household.farmlandTransferredInFamily', 'Is farmland moving between family members?', 'Une terre agricole est-elle transférée entre membres de la famille?');
yes('household.ownsForestOfAtLeast4Hectares', 'Do you own at least 4 hectares (9.88 acres) of forest on one property?', 'Possédez-vous au moins 4 hectares (9,88 acres) de forêt sur une même propriété?');
yes('household.ownsProvinciallySignificantNaturalLand', 'Has Ontario identified part of your land as a significant wetland, natural area or habitat?', 'L’Ontario a-t-il désigné une partie de votre terrain comme milieu humide, zone naturelle ou habitat d’importance?');
yes('household.ownsDesignatedHeritageProperty', 'Do you own a building with a heritage designation?', 'Possédez-vous un bâtiment désigné à valeur patrimoniale?');

topic = 'loss';
yes('person.relativeDiedFromWorkInOntario', 'Did your spouse, or someone you depended on for money, die because of a job in Ontario?', 'Votre conjoint, ou une personne dont vous dépendiez financièrement, est-il décédé à cause d’un emploi en Ontario?');

topic = 'renovation';
yes('household.planningHomeEnergyUpgrade', 'Do you plan to add insulation, a heat pump, solar panels, new windows or an energy-saving appliance?', 'Prévoyez-vous d’ajouter de l’isolant, une thermopompe, des panneaux solaires, de nouvelles fenêtres ou un électroménager économe?');

topic = 'business';
yes('person.startingOrGrowingSmallBusiness', 'Do you want to start, buy or grow a small business?', 'Voulez-vous lancer, acheter ou développer une petite entreprise?');

topic = 'mishap';
yes('household.homeDamagedByNaturalDisaster', 'Did a flood, storm or other natural disaster damage your home?', 'Une inondation, une tempête ou une autre catastrophe naturelle a-t-elle endommagé votre logement?');
yes('person.hurtOrPropertyDamagedInAccidentWithNoInsurance', 'Were you hurt, or was your property damaged, in a car accident that no car insurance covers?', 'Avez-vous été blessé, ou vos biens ont-ils été endommagés, dans un accident de voiture qu’aucune assurance automobile ne couvre?');
yes('person.lostMoneyToTitleFraudOrRegistryError', 'Did you lose money because of real estate fraud or a mistake in the land registry?', 'Avez-vous perdu de l’argent à cause d’une fraude immobilière ou d’une erreur du registre foncier?');
yes('person.paidForEmergencyCareOutsideCanada', 'Did you pay for emergency medical care outside Canada?', 'Avez-vous payé des soins médicaux d’urgence à l’étranger?');
yes('person.harmedByCrimeAgainstPerson', 'Were you, or someone close to you, hurt by a crime such as an assault or violence at home? You can skip this.', 'Vous ou un proche avez-vous été victime d’un crime, comme une agression ou de la violence à la maison? Vous pouvez passer cette question.');
yes('person.hurtOrSickFromWorkInOntario', 'Were you hurt at a job in Ontario, or did that job make you sick?', 'Vous êtes-vous blessé dans un emploi en Ontario, ou cet emploi vous a-t-il rendu malade?');
yes('person.lostPayFromWorkInjury', 'Did you miss work or earn less because of it?', 'Avez-vous manqué du travail ou gagné moins à cause de cela?');
yes('person.permanentHarmFromWorkInjury', 'Did it leave you with a lasting problem, physical or mental?', 'Cela vous a-t-il laissé un problème durable, physique ou mental?');

topic = 'assistance';
yes('person.cannotPayForFoodOrHousing', 'Do you have trouble paying for food or housing now?', 'Avez-vous actuellement de la difficulté à payer la nourriture ou le logement?');
money('household.countedAssets', 'How much do you and your partner have in savings, investments and other property? Leave out your home, main vehicle, RESPs and RDSPs.', 'Combien possédez-vous, vous et votre conjoint, en épargne, placements et autres biens? Ne comptez pas votre maison, votre véhicule principal, vos REEE ni vos REEI.');
yes('person.receivesOntarioWorksOrOdsp', 'Do you receive Ontario Works or the Ontario Disability Support Program?', 'Recevez-vous Ontario au travail ou le Programme ontarien de soutien aux personnes handicapées?');
yes('person.receivesBcIncomeAssistance', 'Do you receive B.C. income assistance or hardship assistance?', 'Recevez-vous l’aide au revenu ou l’aide pour difficultés de la Colombie-Britannique?');
yes('person.receivesBcDisabilityAssistance', 'Do you receive B.C. disability assistance, with the Persons with Disabilities designation?', 'Recevez-vous l’aide aux personnes handicapées de la Colombie-Britannique, avec la désignation de personne handicapée?');
yes('person.leftBcAssistanceBecauseIncomeRose', 'Did you leave B.C. income or disability assistance because your income went up?', 'Avez-vous cessé de recevoir l’aide au revenu ou l’aide aux personnes handicapées de la Colombie-Britannique parce que votre revenu a augmenté?');
yes('person.receivesQuebecSocialAssistance', 'Do you receive Social Assistance, Social Solidarity, Aim for Employment or Basic Income in Quebec?', 'Recevez-vous l’aide sociale, la solidarité sociale, Objectif emploi ou le revenu de base au Québec?');
yes('person.isDuplessisOrphan', 'As a child, were you an orphan or abandoned, and placed in a Quebec institution between 1935 and 1964? You can skip this.', 'Dans votre enfance, étiez-vous orphelin ou abandonné, et placé dans un établissement du Québec entre 1935 et 1964? Vous pouvez passer cette question.');
yes('person.hadLongTermDisabilitySupportInQuebec', 'For at least 66 of the last 72 months, did you receive Social Solidarity in Quebec, or a QPP or CPP disability pension?', 'Pendant au moins 66 des 72 derniers mois, avez-vous reçu la solidarité sociale au Québec, ou une pension d’invalidité du RRQ ou du RPC?');
yes('household.missingFullOntarioChildBenefit', 'Are you waiting for the Ontario Child Benefit, or getting less than the full amount?', 'Attendez-vous la Prestation ontarienne pour enfants, ou recevez-vous moins que le plein montant?');
yes('person.receivesSocialAssistanceOrWorkersCompensation', 'Do you receive social assistance or workers’ compensation?', 'Recevez-vous de l’aide sociale ou des indemnités pour accident du travail?');
yes('household.behindOnEnergyBill', 'Are you behind on an electricity or gas bill?', 'Avez-vous une facture d’électricité ou de gaz en retard?');

topic = 'newcomer';
yes('person.isRefugeeClaimant', 'Have you made a refugee claim in Canada that is not decided yet?', 'Avez-vous présenté au Canada une demande d’asile qui n’est pas encore réglée?');
yes('person.hasProvincialHealthCoverage', 'Do you have a health card from your province or territory?', 'Avez-vous une carte d’assurance maladie de votre province ou territoire?');
yes('person.trainedOutsideCanadaForRegulatedJob', 'Did you train outside Canada for a trade or profession, and do you need it recognized here?', 'Avez-vous été formé à l’étranger dans un métier ou une profession, et devez-vous le faire reconnaître ici?');
yes('person.isResettledRefugee', 'Were you chosen abroad as a refugee and resettled in Canada?', 'Avez-vous été sélectionné à l’étranger comme réfugié et réinstallé au Canada?');
yes('person.isGovernmentAssistedRefugee', 'Does the government support your resettlement?', 'Le gouvernement soutient-il votre réinstallation?');
yes('person.arrivedWithinLastYear', 'Did you arrive in Canada within the last year?', 'Êtes-vous arrivé au Canada au cours de la dernière année?');
yes('person.inApprovedBridgeTrainingProgram', 'Are you in an Ontario bridge training program for professionals trained abroad?', 'Suivez-vous une formation relais de l’Ontario pour professionnels formés à l’étranger?');

topic = 'indigenous';
money('household.reserveEnergyCostLastYear', 'If your main home is on a reserve, how much did you pay for energy, such as heat and electricity, last year? Enter 0 if it is not.', 'Si votre résidence principale est dans une réserve, combien avez-vous payé d’énergie, comme le chauffage et l’électricité, l’an dernier? Inscrivez 0 si elle n’y est pas.');
yes('person.isIndigenousAndWantsJobTraining', 'Are you First Nations, Inuit or Métis, and do you want job training or help to find work?', 'Êtes-vous membre des Premières Nations, Inuit ou Métis, et voulez-vous une formation ou de l’aide pour trouver un emploi?');
yes('person.isRegisteredUnderIndianAct', 'Are you registered, or entitled to be registered, under the Indian Act?', 'Êtes-vous inscrit, ou avez-vous le droit de l’être, selon la Loi sur les Indiens?');
yes('person.hasIndianStatusCard', 'Do you have a Certificate of Indian Status card, or a temporary confirmation?', 'Avez-vous un certificat de statut d’Indien ou une confirmation temporaire?');
yes('person.hasIncomeSituatedOnReserve', 'Do you have income from work, a business or property on a reserve?', 'Avez-vous un revenu de travail, d’entreprise ou de biens dans une réserve?');
yes('person.placedInFederalBoardingHome', 'As a child, did the federal government place you in a private home so that you could go to school? You can skip this.', 'Dans votre enfance, le gouvernement fédéral vous a-t-il placé dans un foyer privé pour que vous alliez à l’école? Vous pouvez passer cette question.');
yes('person.reclaimingTraditionalIndigenousName', 'Do you want to take back a traditional Indigenous name?', 'Voulez-vous reprendre un nom autochtone traditionnel?');
yes('person.isGettingMarriedInOntario', 'Are you getting married in Ontario soon? The licence fee can be waived if you are both registered under the Indian Act and live on a reserve or Crown land.', 'Allez-vous bientôt vous marier en Ontario? Les frais de licence peuvent être annulés si vous êtes tous deux inscrits selon la Loi sur les Indiens et habitez dans une réserve ou sur une terre de la Couronne.');

topic = 'arts';
yes('person.wantsLanguageImmersion', 'Do you want to join a short French or English immersion program?', 'Voulez-vous participer à un court programme d’immersion en français ou en anglais?');
yes('person.wantsFrenchCourseInQuebec', 'Do you want to take a French course in Quebec?', 'Voulez-vous suivre un cours de français au Québec?');
yes('person.wasStudentThisOrLastSchoolYear', 'Were you a student for at least one term this school year or last?', 'Avez-vous été étudiant pendant au moins une session cette année scolaire ou la précédente?');

topic = 'losses';
yes('person.soldPrincipalResidence', 'Did you sell your main home this year?', 'Avez-vous vendu votre résidence principale cette année?');
yes('person.hasTaxableCapitalGains', 'Did you sell investments or property at a profit this year, outside registered plans?', 'Avez-vous vendu des placements ou des biens à profit cette année, hors régimes enregistrés?');
yes('person.hasUnusedCapitalLosses', 'Do you have capital losses from past years that you have not used? They are on your notice of assessment.', 'Avez-vous des pertes en capital d’années passées que vous n’avez pas utilisées? Elles figurent sur votre avis de cotisation.');
yes('person.hadBusinessInvestmentLoss', 'Did you lose money this year on shares of, or a loan to, a small Canadian company?', 'Avez-vous perdu de l’argent cette année sur des actions d’une petite société canadienne, ou sur un prêt à celle-ci?');
yes('person.soldQualifiedBusinessOrFarmProperty', 'Did you sell shares of your small business, or farm or fishing property?', 'Avez-vous vendu des actions de votre petite entreprise, ou un bien agricole ou de pêche?');
money('person.unusedOntarioTuitionCredits', 'How much in unused Ontario tuition and education amounts does your notice of assessment show? They date from 2017 or before.', 'Quel montant inutilisé de frais de scolarité et d’études de l’Ontario figure sur votre avis de cotisation? Il date de 2017 ou avant.');
money('person.labourSponsoredFundCost', 'How much did you pay for shares of a labour-sponsored fund?', 'Combien avez-vous payé pour des actions d’un fonds de travailleurs?');
yes('person.hasInvestmentTaxCredit', 'Do you have an investment tax credit, for example from a slip, an apprentice you employ or mining shares?', 'Avez-vous un crédit d’impôt à l’investissement, par exemple sur un feuillet, pour un apprenti à votre emploi ou des actions minières?');
yes('person.hasMinimumTaxCarryover', 'Does your notice of assessment show a minimum tax carryover?', 'Votre avis de cotisation indique-t-il un report d’impôt minimum?');
yes('person.repaidTaxedIncome', 'Did you pay back benefits, a pension or a scholarship that you had paid tax on?', 'Avez-vous remboursé des prestations, une pension ou une bourse sur lesquelles vous aviez payé de l’impôt?');
yes('person.paidDeductibleLegalFees', 'Did you pay a lawyer or accountant to dispute a tax, EI or CPP decision, or to collect a pension, severance, wages or support?', 'Avez-vous payé un avocat ou un comptable pour contester une décision sur l’impôt, l’AE ou le RPC, ou pour obtenir une pension, une indemnité de départ, un salaire ou une pension alimentaire?');
yes('person.receivedRetroactiveLumpSum3000', 'Did you receive $3,000 or more in one payment that was owed for past years?', 'Avez-vous reçu en un seul paiement 3 000 $ ou plus dus pour des années passées?');

topic = 'custody';
yes('person.inJail', 'Are you in jail now?', 'Êtes-vous en prison actuellement?');
yes('person.inPrison90DaysOrMore', 'Were you in prison for 90 days or more this year?', 'Avez-vous été en prison pendant 90 jours ou plus cette année?');
yes('person.servingFederalSentence2YearsOrMore', 'Are you serving a federal sentence of 2 years or more?', 'Purgez-vous une peine fédérale de 2 ans ou plus?');
yes('person.taxExemptForeignOfficial', 'Are you, or is your partner, a foreign diplomat or official who pays no tax in Canada?', 'Vous ou votre conjoint êtes-vous un diplomate ou un représentant étranger exempté d’impôt au Canada?');

const OFF_WORK: TopicId[] = ['jobloss', 'leave', 'baby'];
const SHARED: Record<string, TopicId[] | undefined> = {
  'person.wantsFrenchCourseInQuebec': ['arts', 'newcomer'],
  'person.wantsToFinishHighSchoolOrTrade': ['studies', 'jobloss'],
  'person.travelsForHealthCareInQuebec': ['north', 'health'],
  'household.wantsFloodProtection': ['renovation', 'mishap'],
  'person.hasWorkedInQuebec': ['retirement'],
  'child.adoptedFromOntarioSocietyCare': ['baby', 'caregiver'],
  'person.isIndigenousStudentInOntario': ['studies', 'indigenous'],
  'person.hurtOrSickFromWorkInOntario': ['leave', 'disability', 'assistance'],
  'person.lostPayFromWorkInjury': ['leave', 'disability', 'assistance'],
  'person.permanentHarmFromWorkInjury': ['leave', 'disability', 'assistance'],
  'person.temporarilyCaresForSomeoneElsesChild': ['caregiver', 'assistance'],
  'person.works30HoursForOwnNewBusinessOrNonProfit': ['loans', 'business'],
  'person.paysHospitalChronicCareCopayment': ['health', 'caregiver', 'retirement'],
  'person.wasInCareAtAge18': ['studies', 'assistance'],
  'person.goingToCivilOrFamilyCourt': ['support', 'assistance'],
  'household.needsHomeOrVehicleChangesForMobility': ['renovation', 'disability'],
  'person.travelled100KmForSpecialistCare': ['north', 'health'],
  'person.insurableHoursSinceLastClaim': OFF_WORK,
  'person.usualWeeklyPay': OFF_WORK,
  'person.availableAndLookingForWork': ['jobloss', 'fishing'],
  'person.weeklyEarningsDownOver40Percent': ['leave', 'baby'],
  'person.selfEmployedEiAgreementOver12Months': ['leave', 'baby'],
  'person.selfEmployedWorkTimeDownOver40Percent': ['leave', 'baby'],
  'person.fishingEarningsInQualifyingPeriod': ['fishing'],
  'person.livesInLongTermCare': ['retirement', 'disability', 'military'],
  'household.homeTransferredInFamily': ['home', 'loss'],
  'household.publicCareHomeCostLastYear': ['retirement', 'disability', 'military'],
};
/** Turning down "or have no dental insurance" means having some. */
const WHEN_OFF: Record<string, Answer | undefined> = { 'person.hasAccessToPrivateDentalInsurance': true };

export const QUESTIONS: readonly Question[] = list.map((q) => {
  const also = SHARED[q.input]?.filter((t) => t !== q.topic) ?? [];
  const whenOff = WHEN_OFF[q.input];
  return { ...q, ...(also.length > 0 ? { also } : {}), ...(whenOff === undefined ? {} : { whenOff }) };
});

/** Whether a question's topics are all turned down (false), one is chosen (true), or it is still open. */
export function topicState(question: Question, topics: Partial<Record<TopicId, boolean>> | undefined): boolean | undefined {
  const each = [question.topic, ...(question.also ?? [])].map((t) => topics?.[t]);
  return each.includes(true) ? true : each.every((t) => t === false) ? false : undefined;
}

/** Topics and questions about health, disability, prison and immigration. They are asked only after a separate yes. */
export const SENSITIVE_TOPICS: ReadonlySet<TopicId> = new Set<TopicId>(['leave', 'disability', 'health', 'caregiver', 'assistance', 'newcomer', 'indigenous', 'custody']);
const SENSITIVE_INPUTS = new Set(['person.harmedByCrimeAgainstPerson', 'person.travelsForHealthCareInQuebec', 'person.hurtOrSickFromWorkInOntario', 'person.lostPayFromWorkInjury', 'person.permanentHarmFromWorkInjury', 'child.adoptedFromOntarioSocietyCare', 'person.wantsFertilityTreatment', 'person.isOrWasInExtendedSocietyCare', 'person.isIndigenousStudentInOntario', 'person.isDeafAndStudiesInSignLanguageAbroad', 'person.paidForEmergencyCareOutsideCanada', 'child.needsExtraHelpDueToDisability', 'child.parentReceivesQppDisabilityPension', 'child.hasAutismDiagnosis', 'person.wasInCareAtAge18', 'household.needsHomeOrVehicleChangesForMobility', 'child.hasSevereDisabilityWithExtraCosts', 'family.fertilityCostsInCanada', 'person.becamePermanentResidentWithin4YearsOfPurchase', 'household.ownedHomeAdaptedToAvoidCareHome', 'person.immigrationStatus', 'person.sponsorshipAgreementActive', 'child.hasDisabilityTaxCredit',
  'person.experiencedMilitarySexualMisconduct', 'person.childDiedOrMissingFromCrime', 'person.crimeWithinLast3Years', 'person.legallyResponsibleForThatChild', 'person.earned5000BeforeIncident', 'person.offWorkOrAtMostHalfTimeSinceIncident']);
export const isSensitive = (q: Question): boolean => SENSITIVE_TOPICS.has(q.topic) || SENSITIVE_INPUTS.has(q.input);

/** The answer that "this topic does not apply to me" gives to one of its questions. */
export function answerWhenNotApplicable(question: Question): Answer {
  if (question.whenOff !== undefined) return question.whenOff;
  return question.kind === 'yesno' ? false : question.kind === 'choice' ? 'none' : 0;
}
