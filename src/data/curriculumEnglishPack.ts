import {CurriculumDisciplineId, TopicComparison} from './curriculumTypes';

export interface EnglishDisciplineMeta {
  badgeLabel: string;
  title: string;
  subtitle: string;
  source: string;
  quickPrompts: string[];
}

export interface EnglishTopicContent {
  category: string;
  summarySimple: string;
  keyPoints: string[];
  managementOrRules: string[];
  examPearls: string[];
  comparison?: TopicComparison;
  diagramTitle: string;
  diagramExplain: string;
}

export const ENGLISH_DISCIPLINE_META: Record<CurriculumDisciplineId, EnglishDisciplineMeta> = {
  osce: {
    badgeLabel: 'OSCE',
    title: 'OSCE',
    subtitle:
      'Complete clinical OSCE stations across Surgery, Internal Medicine, OB/GYN, and Pediatrics with test panels, imaging interpretation, and viva Q&A.',
    source:
      'Bailey & Love (28th ed · Surgery & Orthopedics) · Davidson (24th ed) & Macleod (15th ed) · Ten Teachers (21st ed) & Williams (26th ed) · Nelson (22nd ed)',
    quickPrompts: [
      'Walk me through an 8-minute Surgical Hernia & Bowel Obstruction OSCE station',
      'Explain Precordial Cardiovascular Exam with murmurs and bedside maneuvers',
      'Detail Severe Preeclampsia MgSO4 monitoring & CTG interpretation',
      'Summarize Pediatric WHO Dehydration Plan A/B/C with exact bolus doses',
    ],
  },
  pharmacology: {
    badgeLabel: 'Pharmacology',
    title: 'Pharmacology',
    subtitle:
      'Comprehensive clinical pharmacology covering PK/PD, autonomic receptors, cardiovascular, renal diuretics, antimicrobials, hematology, endocrine, CNS, and emergency antidotes.',
    source: 'Complete Clinical Pharmacology Reference',
    quickPrompts: [
      'Compare all antihypertensive drug classes with mechanisms and contraindications',
      'Contrast Warfarin, UFH, LMWH, and DOACs including monitoring and antidotes',
      'Detail antibiotics covering MRSA, Pseudomonas, and Anaerobes',
      'Summarize Diabetes drugs (Metformin, SGLT2i, GLP-1, Insulins) and mechanisms',
    ],
  },
  english: {
    badgeLabel: 'English',
    title: 'English',
    subtitle:
      'Complete Medical & Academic English curriculum: all 12 verb tenses, sentence syntax, passive voice, prepositions, modals, clinical roots/suffixes, and medical writing.',
    source: 'Simplified Medical & Academic English Academy',
    quickPrompts: [
      'Explain Present Perfect vs Past Simple with clinical case examples',
      'Break down Conditionals (0, 1, 2, 3) and Passive Voice transformations',
      'List high-yield Medical Prefixes, Roots, and Suffixes for exam mastery',
      'Teach patient history-taking and case presentation phrases in English',
    ],
  },
  ecg: {
    badgeLabel: 'ECG',
    title: 'ECG',
    subtitle:
      'Master 12-lead ECG interpretation systematically: rate, rhythm, axis, intervals, atrial/ventricular arrhythmias, AV blocks, BBBs, STEMI localization, electrolytes, and hypertrophy.',
    source: 'Complete 12-Lead Clinical ECG Mastery',
    quickPrompts: [
      'Step-by-step 8-step systematic 12-lead ECG interpretation checklist',
      'Differentiate Mobitz Type I vs Type II vs 3rd Degree AV Block on strips',
      'Localize STEMI coronary territories (LAD, LCx, RCA) with reciprocal changes',
      'Identify Hyperkalemia vs Hypokalemia ECG progression and emergency Rx',
    ],
  },
  obgyn: {
    badgeLabel: 'Obstetrics & Gynecology',
    title: 'Obstetrics & Gynecology',
    subtitle:
      'Complete OB/GYN curriculum: normal labor & partogram, APH/PPH (4 Ts & E-MOTIVE), hypertensive disorders, early pregnancy emergencies, CTG tracing, AUB (PALM-COEIN), PCOS, and gynecologic oncology.',
    source: 'Obstetrics & Gynaecology by Ten Teachers (21st ed) & Williams Obstetrics (26th ed)',
    quickPrompts: [
      'Compare Placenta Previa vs Placental Abruption vs Vasa Previa step-by-step',
      'Explain Severe Preeclampsia, HELLP syndrome & MgSO4 toxicity protocol',
      'Interpret Fetal CTG strips using DR C BRAVADO and management triggers',
      'Summarize PALM-COEIN AUB classification, PCOS criteria & Cervical screening',
    ],
  },
  medicine: {
    badgeLabel: 'Internal Medicine',
    title: 'Internal Medicine',
    subtitle:
      'Comprehensive Internal Medicine across Cardiology (4-pillar HFrEF), Pulmonology (GINA/GOLD), Gastroenterology & Hepatology, Nephrology, Acid-Base (ABG), Endocrinology, Neurology, Hematology & Rheumatology.',
    source: 'Davidson’s Principles and Practice of Medicine (24th ed) & Macleod’s (15th ed)',
    quickPrompts: [
      'Explain ACS (STEMI vs NSTEMI) acute pathway and HFrEF 4-pillar therapy',
      'Walk through ABG acid-base calculation, Winter formula, and Anion Gap',
      'Detail DKA vs HHS diagnostic criteria, insulin drip, and potassium rules',
      'Compare Nephritic vs Nephrotic syndrome and Acute Stroke thrombolysis window',
    ],
  },
  surgery: {
    badgeLabel: 'General Surgery',
    title: 'General Surgery',
    subtitle:
      'Comprehensive General & Specialty Surgery: acute abdomen, bowel obstruction, hernias, hepatobiliary & pancreas, breast/thyroid/colorectal/urology, ATLS trauma, burns & vascular.',
    source: 'Bailey & Love’s Short Practice of Surgery (28th ed — General Surgery & Orthopedics)',
    quickPrompts: [
      'Differentiate Small vs Large Bowel Obstruction vs Volvulus on Abdominal X-Ray',
      'Explain Hesselbach Triangle, Direct vs Indirect Inguinal & Femoral Hernia repair',
      'Detail Charcot Triad, Reynolds Pentad, Obstructive Jaundice & Ranson Score',
      'Summarize ATLS ABCDE Trauma Survey, Shock classes & Parkland Burns formula',
    ],
  },
  pediatrics: {
    badgeLabel: 'Pediatrics',
    title: 'Pediatrics',
    subtitle:
      'Complete Pediatrics curriculum: NRP & Apgar, neonatal jaundice (updated AAP thresholds) & RDS, Iraqi EPI immunization schedule, developmental milestones, congenital heart disease, respiratory croup/epiglottitis & GI/nephro.',
    source: 'Nelson Textbook of Pediatrics (22nd ed) & Iraqi EPI Guidelines',
    quickPrompts: [
      'Differentiate Physiologic vs Pathologic Neonatal Jaundice & Phototherapy cutoffs',
      'Summarize Developmental Milestones (Gross motor, Fine, Social, Language) 0–18m',
      'Compare Tetralogy of Fallot (Hypercyanotic Tet Spells) vs VSD/PDA shunts',
      'Detail WHO Plan A/B/C Dehydration, Pyloric Stenosis & Intussusception management',
    ],
  },
};

export const CURRICULUM_ENGLISH_PACK: Record<string, EnglishTopicContent> = {
  // ================= PHARMACOLOGY =================
  'pharma-pk-pd': {
    category: 'General Principles',
    summarySimple:
      'Pharmacokinetics (PK) describes how the body handles a drug—Absorption, Distribution, Metabolism, and Excretion (ADME)—while Pharmacodynamics (PD) describes how the drug affects the body via receptor binding (Agonists vs Antagonists) and dose-response curves.',
    keyPoints: [
      'Absorption & Ion Trapping: Weak acids absorb best in acidic stomach pH and are trapped/excreted faster in alkaline urine (e.g., NaHCO3 for Aspirin overdose); weak bases trap in acidic environments. IV bioavailability (F) = 100%.',
      'Volume of Distribution (Vd = Amount / Plasma Conc.): High Vd (e.g., Digoxin, Chloroquine) indicates extensive tissue sequestration—NOT removable by hemodialysis.',
      'Metabolism: Phase I (CYP450 oxidation/reduction/hydrolysis) vs Phase II (Conjugation: glucuronidation, acetylation, sulfation—generally preserved in elderly & severe liver disease except late failure).',
      'CYP450 Inducers (CRAP GPS: Carbamazepine, Rifampin, Alcohol chronic, Phenytoin, Griseofulvin, Phenobarbital, St. John’s Wort) ↓ drug levels; Inhibitors (SICKFACES.COM: Ciprofloxacin, Ketoconazole/Azoles, Cimetidine, Erythromycin, Amiodarone, Ritonavir) ↑ drug toxicity.',
      'Therapeutic Index (TI = TD50 / ED50): Narrow-TI drugs requiring monitoring include Warfarin, Digoxin, Lithium, Aminoglycosides, Theophylline, Vancomycin, and Phenytoin.',
    ],
    managementOrRules: [
      'Loading Dose = (Target Cp × Vd) / F — depends solely on Vd, UNCHANGED in renal failure.',
      'Maintenance Dose = (Target Cp × Clearance) / F — depends on Clearance, MUST be reduced in renal/hepatic impairment.',
      'Time to Steady State (Css) = 4 to 5 half-lives (t1/2 = 0.7 × Vd / CL), independent of dose size or frequency.',
      'Zero-Order Kinetics (constant amount eliminated/hour: Phenytoin, Ethanol, High-dose Aspirin — Mnemonic PEA) carries high risk of sudden non-linear toxicity.',
    ],
    examPearls: [
      'Adding Rifampin to a patient on Warfarin drops INR (thrombosis risk); adding Ciprofloxacin or Fluconazole spikes INR (bleeding risk).',
      'Competitive antagonists shift the agonist curve to the RIGHT (↑ EC50 / ↓ potency) without lowering Emax; non-competitive antagonists lower Emax.',
    ],
    comparison: {
      title: 'CYP450 Inducers vs Inhibitors',
      headers: ['Class', 'Key Prototype Drugs', 'Clinical Effect'],
      rows: [
        [
          'CYP Inducers',
          'Rifampin, Phenytoin, Carbamazepine, Phenobarbital',
          'Accelerate drug clearance; cause OCP failure & subtherapeutic Warfarin/Tacrolimus',
        ],
        [
          'CYP Inhibitors',
          'Azoles, Macrolides, Ciprofloxacin, Cimetidine, Amiodarone, Ritonavir',
          'Slow metabolism and elevate plasma levels → toxicity (Warfarin bleed, Digoxin toxicity)',
        ],
      ],
    },
    diagramTitle: 'Dose-Response Curves & Therapeutic Window (TD50 / ED50)',
    diagramExplain:
      'Illustrates Full Agonist vs Partial Agonist vs Competitive Antagonist shifts alongside toxic and sub-therapeutic concentration zones.',
  },
  'pharma-ans': {
    category: 'Autonomic Nervous System',
    summarySimple:
      'The ANS divides into Sympathetic (Fight-or-Flight via Norepinephrine/Epinephrine on α/β receptors) and Parasympathetic (Rest-and-Digest via Acetylcholine on Muscarinic M1–M3 and Nicotinic receptors).',
    keyPoints: [
      'Muscarinic Agonists (M1–M3): Trigger DUMBBELSS (Diarrhea, Urination, Miosis, Bronchospasm, Bradycardia, Lacrimation, Sweating). Pilocarpine treats glaucoma/xerostomia; Neostigmine treats Myasthenia Gravis & post-op ileus (does not cross BBB, unlike Physostigmine).',
      'Muscarinic Antagonists (Atropine, Ipratropium, Scopolamine): Tachycardia, mydriasis, dry mouth, urinary retention, constipation ("Hot as a hare, dry as a bone, red as a beet, blind as a bat, mad as a hatter").',
      'Epinephrine (α1 + β1 + β2): Low-dose favors β2 vasodilation; high-dose favors α1 vasoconstriction. First-line IM drug for Anaphylaxis (0.3–0.5 mg IM anterolateral thigh).',
      'Norepinephrine (α1 > β1): Potent vasoconstrictor increasing SVR and MAP with reflex bradycardia—first-line vasopressor in Septic Shock.',
      'Beta-Blockers: β1-selective (Metoprolol, Bisoprolol, Atenolol, Esmolol) vs Non-selective (Propranolol, Carvedilol [α1+β1+β2], Labetalol).',
    ],
    managementOrRules: [
      'Organophosphate Poisoning: Give Atropine FIRST (titrate until lung secretions clear—bronchorrhea stops), then Pralidoxime (2-PAM) to regenerate Acetylcholinesterase at NMJ before "aging".',
      'Pheochromocytoma Crisis: ALWAYS administer α-blocker (Phenoxybenzamine / Phentolamine) BEFORE β-blocker to prevent unopposed α1 hypertensive crisis.',
      'Cocaine-induced Chest Pain: Avoid non-selective β-blockers; use Benzodiazepines + Nitrates / Phentolamine.',
    ],
    examPearls: [
      'Propranolol masks tachycardia/tremor of hypoglycemia, EXCEPT diaphoresis (sweating is mediated by sympathetic cholinergic M3 fibers!).',
      'Tamsulosin selectively blocks α1A prostate receptors with minimal orthostatic hypotension compared to Prazosin/Terazosin.',
    ],
    diagramTitle: 'Autonomic Receptor Map: α1, β1, β2 & M2/M3 Pathways',
    diagramExplain:
      'G-protein signaling (Gq, Gs, Gi) with selective agonists, antagonists, and emergency antidotes.',
  },
  'pharma-cvs': {
    category: 'Cardiovascular',
    summarySimple:
      'Cardiovascular drugs act across four targets: RAAS inhibition (ACEi/ARBs/MRA), vasodilation (CCBs/Nitrates/Hydralazine), sympathetic blockade (Beta-blockers), and volume reduction (Diuretics).',
    keyPoints: [
      'ACE Inhibitors (-pril: Lisinopril, Enalapril, Ramipril): Block Angiotensin II formation and efferent glomerular arteriolar constriction (nephroprotective in DM/proteinuria). Cause dry cough & angioedema (↑ Bradykinin), hyperkalemia; CONTRAINDICATED in pregnancy and bilateral renal artery stenosis.',
      'ARBs (-sartan: Losartan, Valsartan, Candesartan): Block AT1 receptors directly with no cough/angioedema.',
      'Calcium Channel Blockers: Dihydropyridines (Amlodipine, Nifedipine) act on vascular smooth muscle → peripheral ankle edema, flushing; Non-DHPs (Verapamil, Diltiazem) slow SA/AV conduction → bradycardia, constipation (avoid with β-blockers).',
      'Nitrates (Nitroglycerin, Isosorbide dinitrate): Dilate veins > arteries → ↓ Preload and myocardial O2 demand. Strictly contraindicated within 24–48h of PDE-5 inhibitors (Sildenafil/Tadalafil) due to fatal hypotension.',
      '4 Mortality-Reducing Pillars in HFrEF: (1) ARNI (Sacubitril/Valsartan) or ACEi/ARB, (2) Evidence-based β-blocker (Carvedilol, Bisoprolol, Metoprolol succinate), (3) MRA (Spironolactone/Eplerenone), (4) SGLT2i (Empagliflozin/Dapagliflozin).',
    ],
    managementOrRules: [
      'Digoxin improves symptoms/hospitalizations without lowering mortality; toxicity precipitated by Hypokalemia and renal failure (treat severe toxicity with Digoxin Immune Fab).',
      'Amiodarone (Class III) prolongs QT (low Torsades risk) and requires baseline/periodic PFTs (pulmonary fibrosis), TFTs (hypo/hyperthyroidism), LFTs, and corneal/skin checks.',
      'Adenosine (6mg → 12mg rapid IV push with arm elevation) is first-line for stable narrow-complex SVT (half-life <10 sec; blocked by Theophylline, potentiated by Dipyridamole).',
    ],
    examPearls: [
      'Safe antihypertensives in Pregnancy: Labetalol, Nifedipine (ER), Methyldopa (Hydralazine for acute severe HTN); NEVER ACEi/ARBs/Spironolactone.',
      'Hydralazine + Isosorbide dinitrate is an evidence-based mortality-reducing alternative in Black patients or renal failure intolerant of ACEi/ARB.',
    ],
    diagramTitle: 'RAAS Cascade & Antihypertensive Drug Targets',
    diagramExplain:
      'Maps Renin, ACEi, ARBs, Aldosterone antagonists, and the 4 HFrEF survival pillars.',
  },
  'pharma-diuretics': {
    category: 'Renal & Diuretics',
    summarySimple:
      'Diuretics inhibit Na+ reabsorption along distinct nephron segments, predicting their natriuretic potency and specific effects on K+, Ca2+, Mg2+, and acid-base balance.',
    keyPoints: [
      'Carbonic Anhydrase Inhibitors (Acetazolamide — PCT): Mild diuresis, normal anion gap metabolic acidosis; used for glaucoma, altitude sickness prophylaxis, and metabolic alkalosis.',
      'Osmotic Diuretics (Mannitol — PCT/Loop): Raises tubular osmolarity to pull water; reduces intracranial & intraocular pressure. Contraindicated in pulmonary edema / anuria.',
      'Loop Diuretics (Furosemide, Bumetanide, Torsemide — Thick Ascending Limb): Block NKCC2 cotransporter; most potent (effective even if GFR <30). Cause Hypokalemia, Metabolic Alkalosis, Hypocalcemia ("Loops Lose Calcium"), Ototoxicity, and Sulfonamide hypersensitivity (Ethacrynic acid is non-sulfa).',
      'Thiazides (Hydrochlorothiazide, Chlorthalidone, Indapamide — DCT): Block Na+/Cl- symporter; ↑ Ca2+ reabsorption (used for recurrent Calcium kidney stones & osteoporosis), cause HyperGLUC (Hyperglycemia, Hyperlipidemia, Hyperuricemia/Gout, Hypercalcemia) + Hyponatremia.',
      'K+-Sparing (Spironolactone, Eplerenone, Amiloride, Triamterene — Collecting Duct): Prevent hypokalemia, reduce mortality in cirrhosis ascites & HFrEF. Spironolactone causes gynecomastia (Eplerenone is selective).',
    ],
    managementOrRules: [
      'Acute Pulmonary Edema: IV Furosemide (immediate venodilation + diuresis).',
      'Nephrogenic Diabetes Insipidus: paradoxical use of Thiazides + Amiloride (especially Lithium-induced NDI).',
    ],
    examPearls: [
      'Mnemonic for Loop & Thiazide acid-base effect: Both cause Metabolic ALKALOSIS; Carbonic anhydrase inhibitors & K+-sparing cause Metabolic ACIDOSIS.',
    ],
    diagramTitle: 'Nephron Map: 5 Diuretic Classes & Electrolyte Alterations',
    diagramExplain:
      'Shows exact tubular targets (PCT, Loop of Henle, DCT, Collecting Duct) and Ca2+/K+/pH shifts.',
  },
  'pharma-antimicrobials': {
    category: 'Antimicrobials',
    summarySimple:
      'Antimicrobials selectively target bacterial Cell Wall synthesis, 30S/50S Ribosomes, Nucleic Acids (DNA gyrase/RNA polymerase), or Folate metabolism.',
    keyPoints: [
      'Beta-Lactams (Penicillins, Cephalosporins, Carbapenems, Aztreonam): Inhibit transpeptidase (PBP) cross-linking. Piperacillin-Tazobactam, Ceftazidime, Cefepime, Meropenem, and Ciprofloxacin cover Pseudomonas.',
      'MRSA Coverage: Vancomycin (watch Nephrotoxicity & Red Man / Infusion reaction—slow infusion!), Linezolid (covers VRE; risk of thrombocytopenia & serotonin syndrome with SSRIs), Daptomycin (inactivated by lung surfactant—NEVER use for pneumonia!).',
      '30S Inhibitors: Aminoglycosides (Gentamicin, Amikacin — aerobic Gram-negatives only, need O2; nephrotoxic/ototoxic/teratogenic) & Tetracyclines (Doxycycline — Chlamydia, Rickettsia, Lyme, Acne; chelates Ca2+/Fe2+, teeth discoloration in children <8y & pregnancy).',
      '50S Inhibitors: Macrolides (Azithromycin, Clarithromycin — atypicals Mycoplasma/Legionella, QT prolongation) & Clindamycin (anaerobes above diaphragm, high C. diff risk).',
      'Metronidazole: Anaerobic bacteria below diaphragm & protozoa (Giardia, Trichomonas, Amoeba, C. diff); causes Disulfiram-like reaction with alcohol & metallic taste.',
    ],
    managementOrRules: [
      'C. difficile Colitis First-Line: Oral Vancomycin or Fidaxomicin (Metronidazole only if mild & alternatives unavailable).',
      'Surgical Prophylaxis: Cefazolin 30–60 min before incision (+ Metronidazole for colorectal cases).',
      'Anti-TB RIPE Regimen: Rifampin (red-orange secretions, CYP inducer), Isoniazid (peripheral neuropathy → ALWAYS co-prescribe Vitamin B6 Pyridoxine!), Pyrazinamide (hyperuricemia/hepatotoxic), Ethambutol (optic neuritis/red-green color blindness).',
    ],
    examPearls: [
      'Aztreonam has NO cross-allergy with Penicillins (safe for severe penicillin-anaphylactic patients requiring Gram-negative coverage).',
      'TMP-SMX treats Pneumocystis jirovecii (PJP) pneumonia, Toxoplasma prophylaxis, and uncomplicated UTIs.',
    ],
    diagramTitle: 'Bacterial Targets: Cell Wall, 30S, 50S, DNA & Folate',
    diagramExplain:
      'Visual map categorizing bactericidal vs bacteriostatic antibiotics inside the bacterial cell.',
  },
  'pharma-anticoag': {
    category: 'Hematology & Coagulation',
    summarySimple:
      'Hemostasis therapy spans Antiplatelets (arterial clots: ACS/stroke), Anticoagulants (venous DVT/PE & AF stroke prevention), and Fibrinolytics (emergent clot dissolution).',
    keyPoints: [
      'Unfractionated Heparin (UFH): Binds Antithrombin III → inhibits Factors IIa & Xa equally; monitored via aPTT; safe in severe renal failure; antidote = Protamine Sulfate. Watch for HIT (platelets drop >50% after 5–10 days → stop heparin immediately & start Argatroban/Bivalirudin!).',
      'LMWH (Enoxaparin): Anti-Xa > IIa, predictable SQ dosing, cleared renally (avoid if CrCl <30); partial reversal with Protamine.',
      'Warfarin: Inhibits Vitamin K Epoxide Reductase (Factors II, VII, IX, X, Protein C & S); monitored via PT/INR; teratogenic; always bridge initially with Heparin in acute DVT due to transient Protein C depletion (skin necrosis risk). Reversal: Vitamin K + 4-Factor PCC (or FFP) for major bleeding.',
      'DOACs: Rivaroxaban / Apixaban / Edoxaban (Direct Xa inhibitors; Apixaban has least renal dependence); Dabigatran (Direct Thrombin IIa inhibitor, reversed by Idarucizumab; Andexanet alfa reverses Xa inhibitors).',
      'Antiplatelets: Aspirin (irreversible COX-1/TXA2), Clopidogrel/Prasugrel/Ticagrelor (P2Y12 inhibitors—DAPT post-PCI).',
    ],
    managementOrRules: [
      'Anticoagulant Safe in Pregnancy: LMWH or UFH (neither crosses the placenta; NEVER Warfarin or DOACs!).',
      'Massive PE / Acute Ischemic Stroke (<4.5h): Alteplase (tPA) converts plasminogen → plasmin; antidote for thrombolytic hemorrhage = Aminocaproic acid / TXA + Cryoprecipitate.',
    ],
    examPearls: [
      'Clopidogrel is a prodrug activated by CYP2C19—Omeprazole inhibits CYP2C19 (use Pantoprazole if PPI needed with Clopidogrel).',
    ],
    diagramTitle: 'Coagulation Cascade & Sites of Heparin, Warfarin, DOACs & tPA',
    diagramExplain:
      'Intrinsic vs Extrinsic vs Common pathways mapped to lab tests (aPTT vs PT/INR) and antidotes.',
  },
  'pharma-endocrine': {
    category: 'Endocrinology',
    summarySimple:
      'Endocrine pharmacology regulates glycemic control (Insulins & oral/injectable agents), thyroid axis disorders, and glucocorticoid replacement/suppression.',
    keyPoints: [
      'Metformin: First-line Type 2 DM; ↓ hepatic gluconeogenesis & ↑ insulin sensitivity; causes GI upset & Vitamin B12 deficiency; AVOID if eGFR <30, contrast/hypoxia/sepsis (risk of fatal Lactic Acidosis).',
      'SGLT2 Inhibitors (Empagliflozin, Dapagliflozin): Block PCT glucose reabsorption → weight loss, ↓ BP, proven mortality benefit in HFrEF & CKD! Side effects: mycotic UTI/candidiasis & euglycemic DKA.',
      'GLP-1 Agonists (Semaglutide, Liraglutide): ↑ Glucose-dependent insulin, slow gastric emptying, promote marked weight loss & CV benefit.',
      'Insulins: Rapid-acting (Lispro, Aspart — onset 15 min, peak 1h), Short-acting Regular (IV use in DKA!), Intermediate NPH (peak 4–10h), Long-acting Peakless Basal (Glargine, Detemir, Degludec).',
      'Thyroid: Levothyroxine (T4, take fasting morning 30–60 min pre-breakfast); Antithyroids (Carbimazole/Methimazole vs Propylthiouracil — PTU preferred ONLY in 1st trimester pregnancy & Thyroid Storm because PTU also blocks peripheral T4→T3 conversion; watch agranulocytosis!).',
    ],
    managementOrRules: [
      'Chronic Corticosteroids (>2–3 weeks): NEVER stop abruptly (HPA axis suppression → Adrenal Crisis). Screen for osteoporosis, hyperglycemia, HTN, Cushingoid features, and GI ulcer risk.',
    ],
    examPearls: [
      'Sulfonylureas (Glibenclamide, Glimepiride) cause hypoglycemia and weight gain; Thiazolidinediones (Pioglitazone) cause fluid retention and exacerbate Heart Failure.',
    ],
    diagramTitle: 'Insulin Action Profiles & Diabetes / Thyroid Pharmacology',
    diagramExplain:
      'Time-action curves comparing Lispro, Regular, NPH, and Glargine alongside T4/T3 synthesis targets.',
  },
  'pharma-cns': {
    category: 'CNS & Toxicology',
    summarySimple:
      'CNS drugs modulate GABA, Glutamate, Dopamine, and Serotonin synapses, while rapid toxicology recognition pairs classic toxidromes with exact emergency antidotes.',
    keyPoints: [
      'Antidepressants: SSRIs (Fluoxetine, Sertraline — first-line; watch sexual dysfunction & Serotonin Syndrome with MAOIs/Linezolid/Tramadol); TCAs (Amitriptyline — cardiotoxic wide QRS >100ms → treat overdose with IV Sodium Bicarbonate!).',
      'Antipsychotics: Typical (Haloperidol — high EPS: acute dystonia [treat with Benztropine/Diphenhydramine], akathisia, tardive dyskinesia, Neuroleptic Malignant Syndrome [treat with Dantrolene + Bromocriptine]); Atypical (Clozapine — agranulocytosis weekly WBC, Olanzapine — metabolic syndrome).',
      'Antiepileptics: Valproate (broad spectrum, teratogenic neural tube defects/hepatotoxic), Carbamazepine (focal seizures/trigeminal neuralgia, SIADH, Stevens-Johnson HLA-B*1502), Levetiracetam (renal clearance, minimal drug interactions).',
      'Opioids & Sedatives: Morphine/Fentanyl respiratory depression → Naloxone; Benzodiazepines → Flumazenil (avoid in chronic users/TCA co-ingestion due to seizure risk).',
    ],
    managementOrRules: [
      'Status Epilepticus Ladder: (1) IV Lorazepam / IM Midazolam → (2) IV Levetiracetam, Fosphenytoin, or Valproate → (3) Anesthesia Propofol/Midazolam infusion.',
      'Paracetamol (Acetaminophen) Overdose: N-Acetylcysteine (NAC) guided by Rumack-Matthew nomogram (greatest efficacy within 8 hours).',
    ],
    examPearls: [
      'Toxicology Antidotes Must-Know: Methanol/Ethylene glycol → Fomepizole; Iron → Deferoxamine; Beta-blocker → Glucagon; Organophosphates → Atropine + 2-PAM; Carbon Monoxide → 100% High-flow O2.',
    ],
    diagramTitle: 'CNS Synapse Targets & Emergency Antidote Matrix',
    diagramExplain:
      'GABA-A, NMDA, Monoamine reuptake, and dopamine pathways paired with toxicologic reversal agents.',
  },

  // ================= ENGLISH ACADEMY =================
  'eng-tenses': {
    category: 'Core Grammar',
    summarySimple:
      'English uses 12 verb tenses formed by crossing 3 Time Frames (Past, Present, Future) with 4 Aspects (Simple, Continuous, Perfect, Perfect Continuous). Mastering their core timelines clarifies clinical histories and academic writing.',
    keyPoints: [
      'Present Simple (V1 / V1+s): Facts, habits, clinical definitions ("Insulin lowers blood glucose"). Present Continuous (am/is/are + V-ing): Happening right now ("The nurse is checking vitals").',
      'Present Perfect (has/have + V3): Past action with present relevance or unfinished duration ("The patient has had chest pain for 2 hours"). NEVER use specific finished past time markers like "yesterday"!',
      'Past Simple (V2): Completed action at a specific past time ("He underwent appendectomy in 2022"). Past Continuous (was/were + V-ing): Ongoing background action interrupted by Past Simple ("He was walking when he collapsed").',
      'Past Perfect (had + V3): The "Earlier Past" before another past event ("By the time EMS arrived, the seizure had stopped").',
      'Future Forms: Will (spontaneous decision/prediction), Going to (prior plan/evidence), Future Perfect (will have + V3 — completed before a future deadline).',
    ],
    managementOrRules: [
      'History Taking Formula: Use Present Perfect Continuous ("How long have you been experiencing this cough?") for ongoing symptoms, and Past Simple ("When did the fever start?") for onset.',
      'Always match tense consistency inside research abstracts: Background = Present Simple; Methods/Results = Past Simple; Conclusions = Present Simple.',
    ],
    examPearls: [
      'Since + Starting Point (since Monday / 2020); For + Duration (for 3 days / two hours).',
      'Stative verbs (know, believe, belong, seem) normally resist Continuous (-ing) forms.',
    ],
    comparison: {
      title: 'Present Perfect vs Past Simple',
      headers: ['Feature', 'Present Perfect (has/have + V3)', 'Past Simple (V2)'],
      rows: [
        ['Time Focus', 'Action connected to NOW / unspecified time', 'Finished at a stated past time'],
        ['Keywords', 'since, for, already, yet, ever, recently', 'yesterday, last week, in 2019, ago'],
        ['Example', 'She has taken her morning dose.', 'She took her morning dose at 8 AM.'],
      ],
    },
    diagramTitle: 'Visual Timeline of All 12 English Tenses',
    diagramExplain:
      'Graphical timeline placing Simple, Continuous, Perfect, and Perfect Continuous across Past, Present, and Future.',
  },
  'eng-sentence': {
    category: 'Syntax & Structure',
    summarySimple:
      'Clear medical and academic English relies on accurate Subject-Verb-Object clause structure, properly punctuated complex/compound sentences, Passive Voice objectivity, and Conditional logic.',
    keyPoints: [
      'Sentence Types: Simple (1 independent clause), Compound (2 independent clauses joined by FANBOYS: For, And, Nor, But, Or, Yet, So), Complex (independent + dependent clause using because, although, whereas, if).',
      'Passive Voice (Be + V3): Shifts focus from the doer to the action/patient—standard in medical reports ("A CT scan was performed"; "Antibiotics were administered"). Keep tense of BE matched to active verb.',
      'Conditionals: Zero (General scientific truth: If + Present, Present), 1st (Real future: If + Present, Will + V1), 2nd (Hypothetical present: If + Past Simple, Would + V1), 3rd (Unreal past regret: If + Had + V3, Would have + V3).',
      'Relative Clauses: Who (people), Which (things), That (restrictive), Whose (possession), Where (places).',
    ],
    managementOrRules: [
      'Avoid Comma Splices (joining two complete sentences with only a comma): fix with a period, semicolon (;), or comma + FANBOYS.',
      'Subject-Verb Agreement: Match the verb to the TRUE subject, ignoring prepositional phrases ("The severity of the symptoms WAS concerning").',
    ],
    examPearls: [
      'Inverted 2nd Conditional ("Were the patient unstable, we would intubate") and "Neither/Nor" take the verb matching the closer subject.',
    ],
    diagramTitle: 'English Clause Tree & Active-to-Passive Conversion',
    diagramExplain:
      'Breaks down S-V-O structure, FANBOYS connectors, conditionals, and passive transformation steps.',
  },
  'eng-prepositions-modals': {
    category: 'Usage & Modals',
    summarySimple:
      'Prepositions express exact time/place/clinical relationships (at, on, in, between, among), while Modal Verbs express clinical certainty, obligation, and polite patient communication.',
    keyPoints: [
      'Time/Place Prepositions Triangle: AT = exact clock/point (at 8 PM, at the bedside); ON = days/dates/surfaces (on Monday, on the skin); IN = months/years/enclosed spaces (in June, in the ICU).',
      'High-Yield Clinical Prepositions: "Allergic TO penicillin", "Complain OF pain", "Diagnosed WITH diabetes", "Suffer FROM asthma", "Admitted TO the ward", "Consistent WITH pneumonia".',
      'Modals of Certainty: Must (95% certain deduction), Should (expectation/medical advice), May/Might/Could (30–50% possibility), Can’t (logical impossibility).',
      'Obligation: Must (internal/strict rule) vs Have to (external necessity) vs Must not (PROHIBITED: "You must not stop steroids abruptly") vs Don’t have to (optional/unnecessary).',
    ],
    managementOrRules: [
      'Always follow a modal verb (must, should, may, can, could, would) with a bare infinitive (V1)—NEVER "to" or "-s" or "-ed".',
      'Use polite modal framing during OSCE counseling ("Could you tell me more about...?", "We would recommend...").',
    ],
    examPearls: [
      '"Used to + V1" = past habit no longer true; "Be used to + V-ing/Noun" = accustomed to.',
    ],
    diagramTitle: 'Time/Place Prepositions Pyramid & Modals Certainty Scale',
    diagramExplain:
      'Visual guide comparing AT/ON/IN specificity and ordering modals from Must (certain) to Might (possible).',
  },
  'eng-medical-english': {
    category: 'Medical & Academic English',
    summarySimple:
      'Decoding 90% of medical terminology becomes effortless once you break words into Prefix (position/quantity) + Combining Root (organ/tissue) + Suffix (pathology/procedure).',
    keyPoints: [
      'Anatomy Roots: Cardi/o (heart), Hepat/o (liver), Nephr/o or Ren/o (kidney), Pneum/o or Pulmon/o (lung), Encephal/o (brain), Gastr/o (stomach), Oste/o (bone), Hem/a (blood).',
      'Diagnostic & Pathologic Suffixes: -itis (inflammation), -osis (abnormal condition), -megaly (enlargement), -pathy (disease), -algia (pain), -emia (blood condition), -penia (deficiency).',
      'Surgical Suffixes: -ectomy (excision/removal), -otomy (cutting into/incision), -ostomy (creating permanent opening), -plasty (surgical repair), -scopy (visual examination).',
      'Prefixes: Brady- (slow), Tachy- (fast), Hyper- (excessive), Hypo- (deficient), Dys- (painful/difficult), Peri- (around), Sub- (under), Poly- (many).',
    ],
    managementOrRules: [
      'Read medical terms from the SUFFIX backwards: e.g., Pericarditis = inflammation (-itis) around (peri-) the heart (-card).',
      'Clinical Presentation Format (SOAP / HPI): Chief Complaint → HPI (SOCRATES for pain: Site, Onset, Character, Radiation, Associated, Timing, Exacerbating/Relieving, Severity) → PMH → Drugs/Allergies → Assessment & Plan.',
    ],
    examPearls: [
      'Common Tricky Pairs: -otomy (temporary incision: laparotomy) vs -ostomy (permanent stoma: colostomy) vs -ectomy (complete removal: appendectomy).',
    ],
    diagramTitle: 'Medical Word Dissection: Prefix + Root + Suffix Matrix',
    diagramExplain:
      'Breaks down real clinical terms into Greek/Latin components alongside OSCE communication cues.',
  },

  // ================= ECG =================
  'ecg-basics-grid': {
    category: 'Foundations & Grid',
    summarySimple:
      'Standard ECG runs at 25 mm/s and 10 mm/mV calibration. Every small box (1 mm) = 0.04s (40 ms) and every large box (5 mm) = 0.20s (200 ms). Follow an 8-step checklist so nothing is missed.',
    keyPoints: [
      'Time Calibration: 1 small square = 0.04s; 1 large square = 0.20s; 5 large squares = 1.0 second; 30 large squares = 6 seconds.',
      'Heart Rate Calculation: Regular rhythm → 300 / large squares between R–R (or 1500 / small squares); Irregular rhythm → count QRS complexes in 30 large squares (6 sec) × 10.',
      'Waveforms: P wave = atrial depolarization (<120 ms, upright in I/II/aVF, inverted in aVR); QRS = ventricular depolarization (<120 ms normal); T wave = ventricular repolarization.',
      'Key Intervals: PR interval = 120–200 ms (3–5 small boxes); QT corrected (QTc = QT / √RR in sec) normal <440–460 ms (Bazett formula; prolonged QTc risks Torsades de Pointes).',
    ],
    managementOrRules: [
      '8-Step Systematic Approach: (1) Calibration/Patient ID → (2) Rate → (3) Rhythm → (4) Axis → (5) P waves & PR → (6) QRS morphology/width → (7) ST segment & T waves → (8) QTc & U waves.',
    ],
    examPearls: [
      'Check aVR first for Lead Reversal: if P wave & QRS are upright in aVR and inverted in Lead I → right/left arm leads are swapped (or Dextrocardia if R waves fail to progress across V1–V6)!',
    ],
    diagramTitle: 'Normal 12-Lead ECG Paper Grid, Waves & Intervals',
    diagramExplain:
      'Calibrated ECG grid showing P-QRS-T-U waves, PR/QRS/QT normal millisecond ranges, and rate rules.',
  },
  'ecg-axis-leads': {
    category: 'Axis & Lead Anatomy',
    summarySimple:
      'Lead I (0°) and Lead aVF (+90°) divide the frontal plane into 4 quadrants, rapidly identifying Normal Axis (-30° to +90°), Left Axis Deviation, Right Axis Deviation, and Extreme Axis.',
    keyPoints: [
      'Two-Lead Quadrant Method: Both I & aVF Upright (+/+) = Normal Axis (0° to +90°). Lead I Up & aVF Down (+/-) = check Lead II: if II is Down → Left Axis Deviation (-30° to -90°); if II is Up → Physiologic (-30° to 0°).',
      'Right Axis Deviation (Lead I Down & aVF Up, -/+): Seen in RVH, Acute Pulmonary Embolism (S1Q3T3), COPD, Left Posterior Fascicular Block, lateral MI.',
      'Left Axis Deviation: Seen in LVH, Left Anterior Fascicular Block, LBBB, inferior MI.',
      'Anatomical Lead Territories: Inferior (II, III, aVF → RCA), Septal (V1–V2 → LAD), Anterior (V3–V4 → LAD), Lateral (I, aVL, V5–V6 → LCx).',
    ],
    managementOrRules: [
      'Normal Precordial R-Wave Progression: Small r in V1 grows progressively taller across V2–V4, becoming dominant R by V5–V6 (transition zone usually V3–V4).',
    ],
    examPearls: [
      '"Leaving each other" (Lead I ↑, aVF ↓) = Left Axis Deviation; "Reaching toward each other" (Lead I ↓, aVF ↑) = Right Axis Deviation.',
    ],
    diagramTitle: 'Hexaxial Cardiac Axis System & Lead I / aVF Quadrants',
    diagramExplain:
      'Visual 360° degree circle plotting normal, LAD, RAD, and northwest extreme axis.',
  },
  'ecg-atrial-arrhythmias': {
    category: 'Atrial Arrhythmias',
    summarySimple:
      'Supraventricular arrhythmias originate above the ventricles and typically produce narrow QRS complexes (<120 ms), differentiated by P-wave presence, atrial rate, and R–R regularity.',
    keyPoints: [
      'Atrial Fibrillation (AF): "Irregularly irregular" R–R intervals + absent distinct P waves (chaotic fibrillatory baseline). Assess CHA2DS2-VASc score for anticoagulation!',
      'Atrial Flutter: Sawtooth flutter waves (best in II, III, aVF, V1) at ~300 bpm atrial rate with fixed 2:1 (HR ~150 bpm), 3:1, or 4:1 ventricular block.',
      'AVNRT / SVT: Sudden onset/offset narrow-complex tachycardia (HR 150–250 bpm), regular rhythm, absent or retrograde buried P waves.',
      'WPW Syndrome (Pre-excitation): Short PR (<120 ms) + slurred QRS upstroke ("Delta wave") via Accessory Pathway (Bundle of Kent).',
    ],
    managementOrRules: [
      'Unstable Tachycardia (hypotension, chest pain, altered mental status, pulmonary edema): Immediate Synchronized DC Cardioversion!',
      'Stable SVT: Vagal maneuvers (modified Valsalva) → IV Adenosine 6mg (then 12mg).',
      'WPW + Atrial Fibrillation: NEVER give AV-nodal blockers (Adenosine, Digoxin, Verapamil, Diltiazem, β-blockers)—they shunt impulses down the accessory pathway triggering fatal VF! Give Procainamide or DC Cardioversion.',
    ],
    examPearls: [
      'Any regular narrow-complex tachycardia at exactly ~150 bpm is Atrial Flutter with 2:1 block until proven otherwise.',
    ],
    diagramTitle: 'Comparison: AF vs Atrial Flutter vs SVT vs WPW Delta Wave',
    diagramExplain:
      'Side-by-side rhythm strips showing sawtooth waves, absent P waves, and delta wave pre-excitation.',
  },
  'ecg-av-blocks': {
    category: 'AV Conduction Blocks',
    summarySimple:
      'AV blocks reflect progressive delay or failure of impulse conduction from atria to ventricles across the AV node or His-Purkinje system—crucial to distinguish benign blocks from pacemaker emergencies.',
    keyPoints: [
      '1st Degree AV Block: Fixed prolonged PR interval (>200 ms / >1 large box); every P wave conducts 1:1. Usually benign.',
      '2nd Degree Mobitz Type I (Wenckebach): Progressive PR prolongation before a dropped QRS ("Longer, longer, longer, DROP!"). Usually AV nodal (benign/inferior MI).',
      '2nd Degree Mobitz Type II: Constant PR intervals followed by sudden unannounced dropped QRS waves! Infranodal (His-Purkinje)—high risk of sudden progression to Complete Heart Block.',
      '3rd Degree (Complete) Heart Block: Complete AV dissociation—atria (P–P regular) and ventricles (R–R regular escape rhythm) beat independently!',
    ],
    managementOrRules: [
      'Symptomatic Bradycardia / High-grade block: IV Atropine 0.5–1 mg (ineffective in Mobitz II/3rd degree infranodal blocks!) → Transcutaneous Pacing / Dopamine/Epinephrine drip → Permanent Pacemaker.',
      'Mobitz Type II and 3rd Degree AV Block ALWAYS require permanent pacemaker evaluation once reversible causes (hyperkalemia, drugs, acute MI) are excluded.',
    ],
    examPearls: [
      'In Inferior MI (RCA), Mobitz I is common and transient; in Anterior MI (LAD), Mobitz II signals extensive septal necrosis requiring pacing.',
    ],
    diagramTitle: 'AV Blocks Ladder: 1st°, Mobitz I, Mobitz II & Complete 3rd°',
    diagramExplain:
      'Visual strips highlighting PR progression vs fixed PR drops and complete P–QRS dissociation.',
  },
  'ecg-bbb': {
    category: 'Bundle Branch Blocks',
    summarySimple:
      'Wide QRS (≥120 ms) with sinus P waves indicates delayed ventricular depolarization via either the Right or Left Bundle Branch. Remember WiLLiaM (LBBB) and MaRRoW (RBBB).',
    keyPoints: [
      'RBBB (MaRRoW): Wide QRS ≥120 ms + rSR’ ("Rabbit ears" / M-shape) in V1–V2 + deep wide slurred S wave in V6 & I + secondary ST/T inversion in V1–V3.',
      'LBBB (WiLLiaM): Wide QRS ≥120 ms + deep broad QS/rS (W-shape) in V1 + notched monophasic broad R wave (M-shape) in V6, I, aVL + appropriate discordance (ST/T opposite QRS).',
      'Pathologic Significance: RBBB can occur in normal young hearts, PE, or ASD; New/presumed-new LBBB ALWAYS signals organic heart disease (ischemia, HTN, cardiomyopathy, AS).',
    ],
    managementOrRules: [
      'Modified Sgarbossa Criteria for STEMI inside LBBB: (1) Concordant ST elevation ≥1 mm in any lead (5 pts), (2) Concordant ST depression ≥1 mm in V1–V3 (3 pts), (3) Excessively discordant ST elevation ≥25% of preceding S-wave depth.',
    ],
    examPearls: [
      'Because LBBB distorts normal ST segments, troponins + Modified Sgarbossa Criteria (NOT ST elevation alone) diagnose acute MI.',
    ],
    diagramTitle: 'RBBB (MaRRoW) vs LBBB (WiLLiaM) in V1 and V6',
    diagramExplain:
      'Compares classic V1/V6 QRS morphologies and Modified Sgarbossa concordance rules.',
  },
  'ecg-ventricular': {
    category: 'Ventricular Emergencies',
    summarySimple:
      'Ventricular rhythms originate below the Bundle of His, yielding wide bizarre QRS complexes (>120–160 ms) and represent immediately life-threatening cardiac arrest emergencies.',
    keyPoints: [
      'Monomorphic Ventricular Tachycardia (VT): Regular wide-complex tachycardia (>100–250 bpm), AV dissociation, fusion beats, capture beats, concordance across precordial leads.',
      'Torsades de Pointes (Polymorphic VT): Twisting QRS amplitude/axis around baseline triggered by prolonged QTc (hypokalemia, hypomagnesemia, antiarrhythmics, macrolides, haloperidol).',
      'Ventricular Fibrillation (VF): Completely chaotic irregular deflections with no identifiable QRS, zero cardiac output.',
    ],
    managementOrRules: [
      'Any wide-complex regular tachycardia in an older patient with coronary disease = VT until proven otherwise!',
      'Pulseless VT / VF → Immediate Unsynchronized Defibrillation (Shock) + High-quality CPR + Epinephrine (1mg q3–5m) + Amiodarone 300mg IV.',
      'VT with a pulse: Unstable → Synchronized Cardioversion; Stable → IV Amiodarone / Procainamide.',
      'Torsades de Pointes First-Line → IV Magnesium Sulfate 2g immediately (even if serum Mg is normal!), plus correct K+ and stop QT-prolonging drugs.',
    ],
    examPearls: [
      'Brugada Criteria & AV Dissociation confirm VT over SVT with aberrancy.',
    ],
    diagramTitle: 'Ventricular Strips: Monomorphic VT, Torsades de Pointes & VF',
    diagramExplain:
      'Distinguishes regular broad-complex VT from undulating Torsades and chaotic VF.',
  },
  'ecg-stemi': {
    category: 'Ischemia & Pericarditis',
    summarySimple:
      'Acute coronary occlusion produces localized convex ST-elevation ≥1 mm in two contiguous leads (≥2 mm in V2–V3 men) accompanied by reciprocal ST depression in opposite leads.',
    keyPoints: [
      'Inferior STEMI (II, III, aVF → RCA 80%): Check Right-sided V4R for RV Infarction (avoid Nitrates! Give fluids!).',
      'Anterior/Anteroseptal STEMI (V1–V4 → LAD): Extensive pump failure / cardiogenic shock risk; watch for Wellens Syndrome (deep biphasic/inverted T waves in V2–V3 pain-free = critical proximal LAD stenosis) & De Winter T waves (upsloping ST depression + tall peaked T waves).',
      'Lateral STEMI (I, aVL, V5–V6 → LCx); Posterior STEMI (ST depression + tall R + upright T in V1–V3 → confirm ST elevation in V7–V9!).',
      'Acute Pericarditis: Diffuse concave ("saddle-shaped") ST elevation across most leads EXCEPT aVR (reciprocal ST depression in aVR + PR segment depression! — classic differentiator from STEMI).',
    ],
    managementOrRules: [
      'Primary PCI within 90–120 min (Door-to-Balloon <90 min) is optimal; if unavailable within 120 min → Thrombolysis within 30 min.',
      'MONA-B + Dual Antiplatelet: Aspirin 300mg + Ticagrelor/Clopidogrel + Heparin/Enoxaparin + Morphine (if needed) + Nitrates (NOT in Inferior/RV MI or Sildenafil!).',
    ],
    examPearls: [
      'Reciprocal ST depression (e.g., in aVL during Inferior STEMI) is >90% specific for acute STEMI over Pericarditis or Early Repolarization.',
    ],
    diagramTitle: '12-Lead Coronary Territories & STEMI vs Pericarditis',
    diagramExplain:
      'Maps RCA, LAD, and LCx leads with convex STEMI + reciprocal changes vs diffuse concave pericarditis.',
  },
  'ecg-electrolytes-hypertrophy': {
    category: 'Electrolytes & Hypertrophy',
    summarySimple:
      'ECG serves as an instant bedside window into lethal Potassium and Calcium disturbances, Digoxin toxicity, Hypothermia, Pulmonary Embolism, and Chamber Enlargement.',
    keyPoints: [
      'Hyperkalemia Progression: Tall peaked T waves → PR prolongation & flattened P wave → Wide QRS → Sine Wave → VF/Asystole! Emergency Tx: IV Calcium Gluconate FIRST (stabilizes myocardium in 1–3 min without lowering K+) → Insulin + Dextrose & Nebulized Salbutamol → Kayexalate/Dialysis.',
      'Hypokalemia Progression: Flattened/inverted T wave → ST depression → Prominent U wave ("T-U fusion") + prolonged QU.',
      'Calcium: Hypercalcemia = Short QT interval; Hypocalcemia = Prolonged QT interval (flat ST segment).',
      'Digoxin: Therapeutic "Scooped/Salvador Dali ST sagging"; Toxicity causes bidirectional VT or PAT with block (enhanced by hypokalemia).',
      'LVH (Sokolow-Lyon): S in V1 + R in V5/V6 ≥ 35 mm; Hypothermia: Osborn (J) waves; PE: Sinus tachycardia (most common) & S1Q3T3.',
    ],
    managementOrRules: [
      'Never wait for serum K+ lab confirmation if ECG shows wide QRS sine wave in a renal patient—administer IV Calcium Gluconate 10% immediately!',
    ],
    examPearls: [
      'Remember Hypothermia J-waves (Osborn) and Hypocalcemia prolonged ST/QT.',
    ],
    diagramTitle: 'ECG Electrolyte Ladder: Hyper/Hypokalemia, Calcium & Digoxin',
    diagramExplain:
      'Stepwise morphology changes across Potassium extremes, Calcium QT shifts, PE, and Digoxin.',
  },

  // ================= OBSTETRICS & GYNECOLOGY =================
  'ob-labor-partogram': {
    category: 'Basic Obstetrics',
    summarySimple:
      'Normal labor progresses through 3 stages monitored closely on the WHO Partogram (Alert vs Action lines) to detect cephalopelvic disproportion or dystocia early and prevent postpartum hemorrhage via AMTSL.',
    keyPoints: [
      'Stage 1: Latent phase (<4–6 cm) and Active phase (≥4–6 cm to 10 cm, dilating ≥1 cm/hr in active labor). Stage 2: Full dilation (10 cm) to delivery (<2h nullipara, <1h multipara without epidural). Stage 3: Delivery of placenta (<30 min).',
      '7 Cardinal Movements: Engagement → Descent → Flexion → Internal Rotation → Extension → External Rotation (Restitution) → Expulsion.',
      'WHO Partogram: Plots cervical dilation against Alert Line (1 cm/hr) and Action Line (4 hours right of Alert Line), plus fetal heart rate q15–30 min, liquor color, molding, contractions, and maternal vitals.',
      'Antenatal Dating: Crown-Rump Length (CRL) in 1st trimester (7–13 weeks) is the most accurate method for gestational age.',
    ],
    managementOrRules: [
      'Crossing Alert Line: Evaluate the 3 Ps (Power contractions, Passenger fetal size/lie/position, Passage pelvic capacity). Augment with Oxytocin ONLY after ruling out CPD.',
      'AMTSL (Active Management of 3rd Stage): Oxytocin 10 IU IM at anterior shoulder delivery + controlled cord traction + uterine massage reduces PPH by ~60%.',
    ],
    examPearls: [
      'Bishop Score ≥8 predicts successful vaginal induction; <6 requires cervical ripening (Prostaglandin E2 dinoprostone or Foley balloon—AVOID prostaglandins with prior uterine scar!).',
    ],
    diagramTitle: 'WHO Partogram (Alert vs Action Line) & Fetal Station (-3 to +3)',
    diagramExplain:
      'Correlates cervical dilation rate, fetal head descent relative to ischial spines (Station 0), and labor stages.',
  },
  'ob-aph-pph': {
    category: 'Obstetric Hemorrhage',
    summarySimple:
      'Any vaginal bleeding after 24 weeks gestation (APH) STRICTLY prohibits digital vaginal exam (PV) until ultrasound excludes Placenta Previa. Postpartum hemorrhage (PPH ≥500 mL vaginal / ≥1000 mL C-section) follows the 4 Ts.',
    keyPoints: [
      'Placenta Previa: Painless bright red bleeding, soft non-tender uterus, fetus typically uncompromised, high presenting part. Linked to prior C-sections (watch for Placenta Accreta!).',
      'Placental Abruption: Sudden severe constant abdominal pain + "Woody hard" tender uterus + dark bleeding (or concealed hemorrhage with shock out of proportion!) + early fetal distress + high DIC risk! Linked to HTN, trauma, smoking.',
      'Vasa Previa: Fetal vessels traverse membranes over internal os → sudden painless bleeding at ROM with immediate sinusoidal/bradycardic CTG → STAT C-section.',
      'PPH 4 Ts: Tone (Uterine Atony 70%—boggy high fundus), Tissue (retained placenta), Trauma (lacerations/rupture), Thrombin (coagulopathy/DIC).',
    ],
    managementOrRules: [
      'APH Rule: Resuscitate (2 IV lines, crossmatch) + Ultrasound BEFORE any speculum/digital PV!',
      'Atonic PPH Escalation: Bimanual uterine massage + Empty bladder → Oxytocin IV → Ergometrine (AVOID in HTN) → Carboprost (AVOID in Asthma) → Misoprostol PR + Tranexamic Acid 1g IV → Bakri Balloon → B-Lynch suture → Artery ligation → Hysterectomy.',
    ],
    examPearls: [
      'Remember Kleihauer-Betke test in Rh-negative mothers with abdominal trauma/bleeding to quantify feto-maternal hemorrhage for extra Anti-D dosing.',
    ],
    comparison: {
      title: 'Placenta Previa vs Placental Abruption',
      headers: ['Feature', 'Placenta Previa', 'Placental Abruption'],
      rows: [
        ['Pain', 'Painless', 'Severe constant abdominal pain'],
        ['Uterine Tone', 'Soft, relaxed, non-tender', 'Tense, rigid ("Woody hard"), tender'],
        ['Bleeding', 'Bright red, visible', 'Dark red or Concealed (shock > visible blood)'],
        ['Fetal Status & DIC', 'Usually normal initially', 'Fetal distress / IUFD & high DIC risk'],
      ],
    },
    diagramTitle: 'APH Differential (Previa vs Abruption vs Vasa) & PPH 4Ts',
    diagramExplain:
      'Anatomical uterine cross-section comparing placental implantation/separation and stepwise PPH tamponade.',
  },
  'ob-hypertension': {
    category: 'High-Risk Pregnancy',
    summarySimple:
      'Preeclampsia is new-onset hypertension (≥140/90) after 20 weeks with proteinuria OR end-organ dysfunction (platelets <100k, LFTs ≥2x, Cr >1.1, cerebral/visual symptoms, pulmonary edema). Delivery is the only definitive cure.',
    keyPoints: [
      'Spectrum: Chronic HTN (<20w), Gestational HTN (>20w, no proteinuria/end-organ signs), Preeclampsia (with/without severe features ≥160/110), Eclampsia (new tonic-clonic seizures).',
      'HELLP Syndrome: Hemolysis (schistocytes, ↑LDH, ↑Bilirubin) + Elevated Liver enzymes + Low Platelets (<100k) presenting classically with epigastric/RUQ pain.',
      'Safe Pregnancy Antihypertensives: Labetalol (1st line), Nifedipine, Methyldopa; Acute severe HTN (≥160/110): IV Labetalol, IV Hydralazine, or Oral Nifedipine (target SBP 140–150, avoid precipitous drop).',
      'Magnesium Sulfate (MgSO4): Drug of choice to prevent and arrest eclamptic seizures (Load 4g IV over 15–20m, Maintain 1g/hr). Monitor hourly: Patellar reflex, RR ≥12–16/min, Urine output ≥30 mL/hr.',
    ],
    managementOrRules: [
      'MgSO4 Toxicity (loss of deep tendon reflexes → respiratory depression): Stop infusion immediately & administer antidote IV Calcium Gluconate 10% (10 mL over 3 min)!',
      'Low-dose Aspirin (75–150 mg daily) started at 12–16 weeks prevents preeclampsia in high-risk pregnancies.',
    ],
    examPearls: [
      'Never give Diazepam or Phenytoin over Magnesium Sulfate for eclampsia.',
    ],
    diagramTitle: 'Severe Preeclampsia, HELLP Criteria & MgSO4 Toxicity Protocol',
    diagramExplain:
      'Clinical threshold flowchart linking BP control, seizure prophylaxis, and Calcium Gluconate rescue.',
  },
  'ob-emergencies-ctg': {
    category: 'Emergencies & Fetal Monitoring',
    summarySimple:
      'Covers 1st trimester bleeding (Ectopic pregnancy—leading cause of early maternal death—and Molar pregnancy), systematic CTG interpretation (DR C BRAVADO), Shoulder Dystocia, and Cord Prolapse.',
    keyPoints: [
      'Ectopic Pregnancy: Amenorrhea + unilateral iliac pain + spotting +/- shoulder-tip pain/syncope. Positive β-hCG with empty uterus at discriminatory zone (>1500–2000 mIU/mL). Stable unruptured (<3.5cm, no heartbeat) → Methotrexate; Unstable/ruptured → STAT Laparoscopy.',
      'Hydatidiform Mole (Molar): Uterus larger than dates, severe hyperemesis, very high β-hCG (>100k), "Snowstorm" vesicular ultrasound. Tx: Suction curettage + strict β-hCG follow-up & contraception for 6–12 months.',
      'CTG (DR C BRAVADO): Baseline 110–160 bpm, Variability 5–25 bpm (best predictor of intact fetal oxygenation), Accelerations (+15×15 reassuring). Decelerations: Early (head compression = benign), Variable (cord compression = reposition + fluids), Late (uteroplacental insufficiency = urgent delivery prep!).',
      'Shoulder Dystocia ("Turtle Sign"): HELPERR—McRoberts maneuver (hyperflex hips) + Suprapubic pressure; NEVER apply fundal pressure or pull hard on fetal head!',
    ],
    managementOrRules: [
      'Cord Prolapse: Elevate presenting part off the cord manually inside vagina + knee-chest / exaggerated Sims position + STAT Category 1 C-section.',
      'Give Anti-D Immunoglobulin (300 mcg / 1500 IU) within 72h to all non-sensitized Rh-negative women after abortion, ectopic, trauma, or delivery.',
    ],
    examPearls: [
      'Sinusoidal CTG pattern indicates severe fetal anemia (e.g., Vasa Previa or severe Rh isoimmunization) requiring emergency delivery.',
    ],
    diagramTitle: 'CTG Strip Interpretation (Early vs Variable vs Late Decelerations)',
    diagramExplain:
      'Matches fetal heart tracing shapes against uterine contractions and immediate clinical actions.',
  },
  'gyn-aub-pcos-onc': {
    category: 'Clinical Gynecology',
    summarySimple:
      'Abnormal Uterine Bleeding follows FIGO PALM-COEIN (Structural vs Non-structural). Also covers PCOS (Rotterdam criteria), PID/Tubo-ovarian abscess, Contraception eligibility, and Cervical/Endometrial/Ovarian oncology.',
    keyPoints: [
      'PALM (Structural): Polyp, Adenomyosis (uniformly boggy tender uterus, dysmenorrhea), Leiomyoma/Fibroids (submucosal = heavy bleeding; intramural/subserosal), Malignancy/Hyperplasia (ALWAYS do Endometrial Biopsy in Postmenopausal Bleeding or AUB ≥45y!).',
      'COEIN (Non-structural): Coagulopathy (vWD), Ovulatory dysfunction (PCOS), Endometrial, Iatrogenic (IUD/hormones), Not yet classified.',
      'PCOS Rotterdam Criteria (need 2 of 3): (1) Oligo/anovulation, (2) Clinical/biochemical hyperandrogenism, (3) Polycystic ovaries on US ("string of pearls"). ↑ Risk of DM2 & Endometrial cancer (progesterone-opposed OCPs protect endometrium!).',
      'PID (Chlamydia/Gonorrhea): Cervical motion tenderness + lower abdominal pain + mucopurulent discharge → Outpatient Ceftriaxone IM + Doxycycline 14d (+ Metronidazole).',
    ],
    managementOrRules: [
      'Postmenopausal Bleeding = Endometrial Carcinoma until proven otherwise → Transvaginal US (strip >4 mm needs Pipelle endometrial biopsy / hysteroscopy).',
      'Cervical Screening: Pap smear + High-risk HPV (16, 18) → Colposcopy; Invasive cervical cancer spreads locally to ureters (hydronephrosis = most common cause of death).',
    ],
    examPearls: [
      'Combined OCPs are contraindicated in Migraine with Aura (stroke risk!), age ≥35 smoking ≥15/day, DVT/PE history, breast cancer, and uncontrolled HTN.',
    ],
    diagramTitle: 'PALM-COEIN Classification, Fibroid Sites & Gynecologic Oncology',
    diagramExplain:
      'Uterine/adnexal schematic distinguishing submucosal/intramural/subserosal fibroids, adenomyosis, and staging.',
  },

  // ================= INTERNAL MEDICINE =================
  'med-cardio': {
    category: 'Cardiology',
    summarySimple:
      'Covers Acute Coronary Syndrome (STEMI vs NSTEMI/UA vs Aortic Dissection), Heart Failure (HFrEF vs HFpEF), Infective Endocarditis (Modified Duke Criteria), and Hypertensive Emergencies.',
    keyPoints: [
      'Chest Pain Triage: Instant ECG (<10 min) + serial Troponin. STEMI = convex ST elevation + reciprocal depression (door-to-balloon PCI <90m). NSTEMI = ST depression / T-inversion + elevated Troponin (risk-stratify GRACE/TIMI, Heparin + DAPT).',
      'Aortic Dissection: Sudden tearing chest pain radiating to interscapular back, >20 mmHg BP difference between arms, widened mediastinum on CXR → Type A (ascending) = STAT Surgery + IV Labetalol/Esmolol (target HR <60, SBP 100–120 BEFORE vasodilators!).',
      'Infective Endocarditis: Fever + new murmur (S. aureus acute/IVDU Tricuspid; Viridans strep subacute/dental; S. bovis → do colonoscopy!). 3 Blood cultures BEFORE antibiotics!',
      'Chronic HFrEF Survival Therapy: ARNI/ACEi + Beta-Blocker + Spironolactone + SGLT2i (+ ICD if EF ≤35% despite therapy).',
    ],
    managementOrRules: [
      'Acute Decompensated Pulmonary Edema (LMNOP): Lasix (Furosemide IV), Morphine (cautious), Nitrates (if SBP >100), Oxygen/NIV CPAP, Position upright.',
      'Cardiac Tamponade (Beck Triad: Hypotension, ↑JVP, Muffled heart sounds + Pulsus paradoxus) → Urgent Echo-guided Pericardiocentesis.',
    ],
    examPearls: [
      'In acute RV infarction (Inferior STEMI + hypotension + clear lungs + ↑JVP): AVOID Nitrates & Diuretics—treat with IV Normal Saline boluses!',
    ],
    diagramTitle: 'Acute Chest Pain Emergency Pathway (STEMI / NSTEMI / Dissection)',
    diagramExplain:
      'Diagnostic & therapeutic decision tree from initial 10-minute ECG to revascularization or aortic repair.',
  },
  'med-resp': {
    category: 'Pulmonology',
    summarySimple:
      'Differentiates obstructive lung diseases (Asthma vs COPD), Pneumonia scoring (CURB-65), Pleural Effusion (Light Criteria), and Pulmonary Embolism (Wells Score / CTPA).',
    keyPoints: [
      'Asthma vs COPD: Asthma = reversible airway obstruction (post-bronchodilator FEV1 increase ≥12% & 200 mL), normal DLCO, diurnal variation. COPD = irreversible (FEV1/FVC <0.70), ↓DLCO in emphysema; target SpO2 88–92% (avoid CO2 narcosis!). Only smoking cessation & LTOT (PaO2 <55) improve COPD mortality.',
      'Pneumonia (CURB-65): Confusion, Urea >7 mmol/L (20 mg/dL), RR ≥30, BP <90/60, Age ≥65. Score 0–1 home (Amoxicillin/Doxycycline); Score 2 hospital; Score ≥3 ICU (IV Co-amoxiclav/Ceftriaxone + Macrolide).',
      'Pleural Effusion (Light Criteria): Exudate if Pleural/Serum Protein >0.5 OR LDH >0.6 OR Pleural LDH >2/3 ULN.',
      'Pulmonary Embolism: Pleuritic pain, tachycardia, tachypnea, clear CXR. Low probability → D-dimer (rules out if negative); High Wells (>4) → Immediate Anticoagulation + CTPA (V/Q scan if renal failure/pregnancy).',
    ],
    managementOrRules: [
      'Life-threatening Asthma (Silent chest, Cyanosis, Bradycardia, Exhaustion, Normal/High PaCO2!): High-flow O2 + Continuous Nebulized Salbutamol + Ipratropium + IV Hydrocortisone + IV Magnesium Sulfate 2g + ICU intubation prep.',
    ],
    examPearls: [
      'A NORMAL or rising PaCO2 in a tiring asthmatic signals imminent respiratory arrest!',
    ],
    diagramTitle: 'Light Criteria (Transudate vs Exudate) & Asthma vs COPD Comparison',
    diagramExplain:
      'Diagnostic threshold diagram for pleural fluid analysis alongside spirometry flow-volume loops.',
  },
  'med-gi-hepatology': {
    category: 'GI, Hepatology & ABG',
    summarySimple:
      'Covers Upper/Lower GI Bleeding, IBD (Crohn vs Ulcerative Colitis), Cirrhosis Complications, and systematic Arterial Blood Gas (ABG) + Anion Gap (MUDPILES) acid-base diagnosis.',
    keyPoints: [
      'Upper GI Bleed: Resuscitate FIRST → IV PPI (Pantoprazole) + Endoscopy within 24h (within 12h if Variceal + IV Octreotide + Ceftriaxone prophylaxis + Band Ligation).',
      'Crohn Disease vs UC: Crohn = skip lesions, transmural, mouth-to-anus (ileocecal most common), non-caseating granulomas, fistulas, "string sign". UC = continuous proximal spread from rectum, mucosal/submucosal only, bloody diarrhea, ↑ toxic megacolon & CRC risk, PSC association.',
      'ABG 4-Step Method: (1) pH (<7.35 acidemia / >7.45 alkalemia) → (2) PaCO2 (respiratory) vs HCO3- (metabolic) primary → (3) Compensation (Winter formula for Met Acidosis: Expected PaCO2 = 1.5×HCO3 + 8 ± 2) → (4) Anion Gap = Na - (Cl + HCO3), normal 8–12.',
      'High Anion Gap Metabolic Acidosis (MUDPILES): Methanol, Uremia, DKA, Propylene glycol, Iron/INH, Lactic acidosis, Ethylene glycol, Salicylates.',
    ],
    managementOrRules: [
      'H. pylori Eradication: Quadruple therapy (PPI + Bismuth + Metronidazole + Tetracycline) or Clarithromycin triple therapy where resistance <15%; confirm cure ≥4 weeks off antibiotics/2w off PPI via Urea Breath or Stool Antigen.',
    ],
    examPearls: [
      'Every 1 g/dL drop in Albumin lowers normal Anion Gap by ~2.5 mEq/L (correct for hypoalbuminemia!).',
    ],
    diagramTitle: 'ABG Acid-Base Flowchart & Anion Gap (MUDPILES) Algorithm',
    diagramExplain:
      'Stepwise tree from pH and PaCO2/HCO3- to Winter compensation check and Anion Gap causes.',
  },
  'med-nephro-endo': {
    category: 'Nephrology & Endocrinology',
    summarySimple:
      'Covers AKI (Pre-renal vs Intrinsic ATN vs Post-renal), Nephrotic vs Nephritic Syndromes, Electrolyte emergencies, DKA vs HHS, Adrenal Crisis, and Cushing Syndrome.',
    keyPoints: [
      'AKI Workup: Ultrasound FIRST to exclude post-renal obstruction! Pre-renal (FENa <1%, BUN:Cr >20:1, hyaline casts) vs ATN (FENa >2%, muddy brown granular casts). Urgent Dialysis Indications (AEIOU): Refractory Acidosis, Electrolytes (Hyperkalemia), Intoxications (Lithium/Salicylates/Alcohols), Overload (Pulmonary edema), Uremia (Pericarditis/Encephalopathy).',
      'Nephrotic (>3.5g/day proteinuria, hypoalbuminemia, generalized edema, hyperlipidemia, hypercoagulable Renal Vein Thrombosis) vs Nephritic (Hematuria, RBC casts, HTN, oliguria, mild proteinuria).',
      'DKA Criteria: Glucose >250 mg/dL, pH <7.3, HCO3 <18, +Ketones/High Anion Gap. HHS: Glucose >600, Osmolality >320, NO severe ketoacidosis (severe dehydration!).',
      'Addisonian Crisis: Refractory hypotension, hyponatremia, hyperkalemia, hypoglycemia, hyperpigmentation → Stat IV Hydrocortisone 100mg + Normal Saline + Dextrose.',
    ],
    managementOrRules: [
      'DKA Potassium Rule: NEVER start Insulin if K+ < 3.3 mEq/L (replete K+ FIRST!); if K+ 3.3–5.2 give IV Insulin + KCl together; if K+ >5.2 start Insulin alone & recheck q2h. Switch to D5½NS when glucose reaches 200–250 to prevent cerebral edema while clearing ketones!',
    ],
    examPearls: [
      'Hyponatremia rapid correction (>8–10 mEq/L/day) triggers Osmotic Demyelination Syndrome (Central Pontine Myelinolysis)—locked-in syndrome!',
    ],
    diagramTitle: 'DKA Management Protocol & Nephrotic vs Nephritic Comparison',
    diagramExplain:
      'Hourly DKA fluid/insulin/K+ algorithm paired with glomerular pathology differences.',
  },
  'med-neuro-heme-rheum': {
    category: 'Neurology, Hematology & Rheumatology',
    summarySimple:
      'Covers Acute Stroke vs Meningitis, Anemias by MCV, Leukemias/Lymphomas, SLE, Rheumatoid Arthritis, and Crystal Arthropathies.',
    keyPoints: [
      'Bacterial Meningitis: Fever, neck stiffness, photophobia, altered mental status → Blood cultures + Dexamethasone + IV Ceftriaxone + Vancomycin (+ Ampicillin if >50y or immunocompromised for Listeria) IMMEDIATELY; do CT Head before LP if focal deficit/papilledema/GCS<12/immunocompromised.',
      'Anemia by MCV: Microcytic (<80: TICS—Thalassemia, Iron deficiency [↓Ferritin, ↑TIBC], Anemia of Chronic Disease, Sideroblastic); Normocytic (80–100: hemolysis [↑retic, ↑LDH, ↓haptoglobin] vs hypoproliferative); Macrocytic (>100: B12 [neuropathy/subacute combined degeneration] vs Folate [NO neuro]).',
      'Rheumatology: RA (MCP/PIP symmetric morning stiffness >1h, anti-CCP, MTX + Folate 1st line); SLE (malar rash, dsDNA/anti-Sm, Hydroxychloroquine for all patients); Gout (negatively birefringent needle crystals) vs Pseudogout (positively birefringent rhomboid crystals).',
    ],
    managementOrRules: [
      'Temporal Arteritis (GCA): New headache >50y + jaw claudication + ESR >50 + vision loss risk → Start High-Dose Prednisolone IMMEDIATELY BEFORE temporal artery biopsy!',
      'Neutropenic Fever (ANC <500 + Temp ≥38.3°C): STAT Blood cultures + IV anti-pseudomonal β-lactam (Cefepime or Piperacillin-Tazobactam).',
    ],
    examPearls: [
      'Always correct Vitamin B12 deficiency BEFORE giving Folate alone—folate fixes anemia while letting B12 spinal cord demyelination worsen irreversibly!',
    ],
    diagramTitle: 'MCV Anemia Classifier & Stroke / Meningitis Emergency Trees',
    diagramExplain:
      'Compares Micro/Normo/Macrocytic labs with urgent neuroimaging/LP sequences.',
  },

  // ================= GENERAL SURGERY =================
  'surg-acute-abdomen-obstruction': {
    category: 'Acute Abdomen & Emergency',
    summarySimple:
      'Rapid localization of peritonitis, acute appendicitis (Alvarado score), perforated peptic ulcer (free air under diaphragm), and differentiating SBO vs LBO vs Volvulus radiologically.',
    keyPoints: [
      'Acute Appendicitis: Periumbilical colic migrating to McBurney point (RIF), anorexia, low-grade fever, Rovsing sign, Psoas sign (retrocecal). CT Abdomen (adults) / Ultrasound (children & pregnancy) → Appendectomy + pre-op antibiotics.',
      'Perforated Peptic Ulcer: Sudden-onset generalized "board-like" abdominal rigidity + absent bowel sounds + Pneumoperitoneum (free air under right hemidiaphragm on Erect CXR) → Resuscitation + IV PPI/Abx + Graham Patch surgical closure.',
      'Small Bowel Obstruction (SBO): Early bilious vomiting, colic, central dilated loops (>3 cm), valvulae conniventes crossing entire lumen, multiple central air-fluid levels; adhesions #1 cause (hernias #2).',
      'Large Bowel Obstruction (LBO): Late feculent vomiting, marked distension, peripheral haustra (do not cross full width), >6 cm colon (>9 cm cecum = perforation danger!); Colorectal CA #1, Diverticular, Volvulus (#3—Sigmoid "Coffee Bean" sign!).',
    ],
    managementOrRules: [
      'Adhesive SBO without strangulation (no fever, tachycardia, leukocytosis, or peritonism): Conservative trial 48h (NPO, NGT, IV fluids, Gastrografin challenge); operate immediately if any strangulation sign develops.',
      'Uncomplicated Sigmoid Volvulus: Flexible sigmoidoscopic decompression + rectal tube → elective sigmoid resection.',
    ],
    examPearls: [
      'Mesenteric Ischemia: Classic "Severe abdominal pain OUT OF PROPORTION to mild physical exam findings" in a patient with Atrial Fibrillation + high serum lactate.',
    ],
    diagramTitle: 'Radiologic Differentiation: SBO vs LBO vs Volvulus vs Pneumoperitoneum',
    diagramExplain:
      'Side-by-side X-ray schematics of central valvulae conniventes, haustra, coffee-bean sigmoid volvulus, and free subdiaphragmatic air.',
  },
  'surg-hernias': {
    category: 'Hernias & Abdominal Wall',
    summarySimple:
      'Groin hernias are classified relative to the Inguinal Ligament, Pubic Tubercle, and Inferior Epigastric Vessels (Hesselbach Triangle). Femoral hernias carry the highest strangulation risk.',
    keyPoints: [
      'Inguinal Hernia: Lies ABOVE and MEDIAL to the pubic tubercle. Indirect (most common overall in both sexes): passes through Deep Ring LATERAL to Inferior Epigastric vessels via patent processus vaginalis. Direct: protrudes through weakened Hesselbach Triangle floor MEDIAL to Inferior Epigastric vessels.',
      'Hesselbach Triangle Borders: Medial = Rectus Abdominis lateral border; Lateral = Inferior Epigastric Vessels; Inferior = Inguinal Ligament.',
      'Femoral Hernia: Lies BELOW and LATERAL to the pubic tubercle (femoral canal medial to femoral vein). More common in women, narrow rigid neck → up to 40% present incarcerated/strangulated → ALWAYS repair surgically!',
      'Definitions: Reducible (returns), Incarcerated/Irreducible (stuck, no ischemia), Obstructed (bowel lumen blocked), Strangulated (compromised blood supply = SURGICAL EMERGENCY!).',
    ],
    managementOrRules: [
      'Elective Inguinal Hernia: Lichtenstein tension-free mesh repair (or Laparoscopic TEP/TAPP for bilateral/recurrent hernias).',
      'Strangulated Hernia: Broad-spectrum antibiotics + urgent open repair + bowel inspection (resect non-viable segments; avoid synthetic mesh in gross contamination).',
    ],
    examPearls: [
      'Littre hernia = Meckel diverticulum inside sac; Richter hernia = antimesenteric bowel wall pinched (strangulates WITHOUT complete bowel obstruction!).',
    ],
    diagramTitle: 'Inguinal Canal, Hesselbach Triangle & Femoral Canal Anatomy',
    diagramExplain:
      'Maps deep/superficial rings, inferior epigastric vessels, inguinal ligament, and pubic tubercle.',
  },
  'surg-hepatobiliary-pancreas': {
    category: 'Hepatobiliary & Pancreas',
    summarySimple:
      'Distinguishes gallstone spectrum (Biliary Colic → Acute Cholecystitis → Choledocholithiasis → Ascending Cholangitis), Painless Malignant Jaundice (Courvoisier Law), and Acute Pancreatitis.',
    keyPoints: [
      'Biliary Colic (<6h RUQ pain, no fever/WBC) vs Acute Cholecystitis (>6h persistent pain, fever, positive Murphy Sign, US shows gallstones + wall >3–4 mm + pericholecystic fluid) → Early Laparoscopic Cholecystectomy (<72h).',
      'Ascending Cholangitis: Charcot Triad (Fever/Rigors + RUQ pain + Jaundice) or Reynolds Pentad (+ Shock + Altered mental status) → IV fluids, Abx, & Urgent ERCP biliary decompression!',
      'Courvoisier Law: Painless progressive obstructive jaundice + palpable non-tender gallbladder = Malignant distal CBD obstruction (Pancreatic head CA or Periampullary tumor) until proven otherwise.',
      'Acute Pancreatitis (need 2 of 3): Epigastric pain radiating to back, Amylase/Lipase ≥3x ULN (Lipase more specific), imaging confirmation. #1 Gallstones, #2 Alcohol. Ranson Criteria & CT severity (necrosis).',
    ],
    managementOrRules: [
      'Acute Pancreatitis Treatment: Aggressive early Ringer Lactate hydration, opioid analgesia, early enteral nutrition once pain settles (NOT prolonged NPO!), ERCP ONLY if concurrent cholangitis/CBD stone.',
    ],
    examPearls: [
      'Cullen sign (periumbilical ecchymosis) and Grey-Turner sign (flank ecchymosis) signal severe hemorrhagic retroperitoneal pancreatitis.',
    ],
    diagramTitle: 'Biliary Tree, Stones vs Pancreatic Head Mass & ERCP Pathway',
    diagramExplain:
      'Anatomical map showing cystic duct, CBD, Sphincter of Oddi, and biliary obstruction workup.',
  },
  'surg-breast-thyroid-colorectal-uro': {
    category: 'Specialty Surgery',
    summarySimple:
      'Covers Breast Triple Assessment, Thyroid malignancy & post-op emergencies, Colorectal carcinoma presentations (Right vs Left colon), and Urologic Emergencies (Testicular Torsion vs Epididymitis).',
    keyPoints: [
      'Breast Triple Assessment: Exam + Imaging (USS <35y / Mammogram ≥35y) + Core Biopsy (ER/PR/HER2). Papillary vs Follicular thyroid CA (Follicular requires lobectomy/histology to show capsular invasion—FNAC cannot distinguish adenoma from carcinoma!).',
      'Colorectal Cancer: Right-sided (cecum/ascending) = occult iron-deficiency anemia, weight loss, palpable mass; Left-sided (sigmoid/rectum) = altered bowel habit, hematochezia, early obstruction ("Apple-core" lesion). CEA monitors recurrence post-op.',
      'Urologic Emergency — Testicular Torsion: Sudden severe scrotal pain in adolescent, high-riding horizontal testis ("Bell-clapper"), ABSENT Cremasteric reflex, negative Prehn sign. DO NOT wait for Doppler if clinical suspicion high → Surgical exploration within 6 hours + bilateral orchidopexy!',
      'Renal Colic: Acute loin-to-groin pain + hematuria → Non-contrast CT KUB (gold standard). Stones <5 mm pass spontaneously with hydration + Tamsulosin; Obstructed Infected Kidney = Emergency Nephrostomy or JJ Stent!',
    ],
    managementOrRules: [
      'Post-thyroidectomy stridor & neck swelling → Open wound sutures immediately at bedside to evacuate hematoma before airway loss!',
    ],
    examPearls: [
      'Painless gross hematuria in an adult smoker = Urothelial Bladder Carcinoma until ruled out by Cystoscopy + CT Urogram.',
    ],
    diagramTitle: 'ATLS & Specialty Surgery Emergency Decision Matrix',
    diagramExplain:
      'Summarizes shock physiology, surgical airway triggers, and acute surgical rescue actions.',
  },
  'surg-trauma-burns-vascular': {
    category: 'Trauma, Burns & Vascular',
    summarySimple:
      'ATLS Primary Survey (ABCDE) prioritizes killing threats first. Covers Tension Pneumothorax, Cardiac Tamponade, Pelvic Fracture, Rule of 9s & Parkland Burn Resuscitation, and Acute Limb Ischemia.',
    keyPoints: [
      'ATLS Primary Survey: A (Airway + C-spine stabilization), B (Breathing: Tension Pneumothorax = Needle decompression 4th/5th ICS anterior axillary adults / 2nd ICS MCL → Chest tube!), C (Circulation: 2 large-bore IVs, control hemorrhage, eFAST scan, massive transfusion 1:1:1 RBC:FFP:Platelets), D (Disability GCS/Pupils), E (Exposure/Prevent hypothermia).',
      'Shock Differentiation: Hypovolemic (↑HR, ↓BP, cold clammy, ↓JVP) vs Neurogenic (spinal cord injury >T6: ↓BP + BRADYCARDIA + warm skin!) vs Obstructive (Tension PTX/Tamponade: ↓BP, ↑HR, ↑JVP).',
      'Burns Resuscitation (Parkland Formula for ≥15–20% TBSA partial/full thickness): 4 mL × Weight (kg) × %TBSA of Ringer Lactate over 24h—give HALF in first 8h from time of burn, HALF over next 16h; titrate to Urine Output 0.5 mL/kg/hr adults (1 mL/kg/hr children).',
      'Acute Limb Ischemia (6 Ps: Pain, Pallor, Pulselessness, Paresthesia, Paralysis, Poikilothermia) → Stat IV Unfractionated Heparin + urgent Embolectomy / Thrombolysis.',
    ],
    managementOrRules: [
      'Suspected Inhalation Injury (singed nasal hairs, soot in sputum, stridor, hoarseness, closed-space fire): Early prophylactic Endotracheal Intubation BEFORE airway edema closes glottis!',
      'Circumferential full-thickness chest or limb burn compromising breathing or distal pulses → Urgent bedside Escharotomy.',
    ],
    examPearls: [
      'Rule of 9s in Adults: Head 9%, Each Arm 9%, Anterior Trunk 18%, Posterior Trunk 18%, Each Leg 18%, Perineum 1%. In Infants, Head = 18% and Each Leg = 14%.',
    ],
    diagramTitle: 'Burns Rule of 9s (Adult vs Pediatric) & Parkland Formula',
    diagramExplain:
      'Visual body surface area map showing adult vs infant percentages and 8h/16h Ringer Lactate split.',
  },

  // ================= PEDIATRICS =================
  'peds-neonatology': {
    category: 'Neonatology',
    summarySimple:
      'Covers Neonatal Resuscitation (NRP Golden Minute), Apgar Scoring, Physiologic vs Pathologic Neonatal Jaundice & Kernicterus prevention, and Neonatal Respiratory Distress Syndrome (RDS vs TTN).',
    keyPoints: [
      'Apgar Score (1 & 5 min): Appearance, Pulse, Grimace, Activity, Respiration (0–2 each). Score 7–10 normal; 4–6 moderate; 0–3 severe. NEVER delay resuscitation to wait for the 1-min Apgar score!',
      'NRP Golden Minute: Warm, dry, stimulate, clear airway if obstructed → Check HR & Breathing → If HR <100 or apneic → Positive Pressure Ventilation (PPV 40–60/min) on room air (21% O2 term); if HR <60 despite 30s effective PPV → Chest compressions 3:1 + Epinephrine.',
      'Neonatal Jaundice: <24h ALWAYS Pathologic (ABO/Rh hemolysis, G6PD, sepsis); >14 days Prolonged (check Conjugated fraction → >20% or >2 mg/dL = Biliary Atresia, needs Kasai procedure <60 days!).',
      'RDS (Surfactant deficiency in preterm <34w): Grunting, nasal flaring, retractions, "Ground-glass + air bronchograms" on CXR → Antenatal Betamethasone prevention, CPAP + Endotracheal Surfactant. vs TTN (term C-section, fluid in fissures, resolves 24–72h).',
    ],
    managementOrRules: [
      'Unconjugated Hyperbilirubinemia: Phototherapy (blue 450 nm light converts bilirubin to water-soluble lumirubin); Exchange Transfusion if approaching kernicterus threshold (~20–25 mg/dL) or acute bilirubin encephalopathy.',
    ],
    examPearls: [
      'Neonatal Sepsis (<72h Early onset: GBS, E. coli, Listeria) → Empiric IV Ampicillin + Gentamicin (or Cefotaxime).',
    ],
    diagramTitle: 'Neonatal Jaundice Timeline (<24h vs Prolonged) & RDS vs TTN',
    diagramExplain:
      'Compares early hemolytic vs physiologic vs cholestatic jaundice alongside preterm RDS CXR management.',
  },
  'peds-epi-growth-nutrition': {
    category: 'Growth, Vaccines & Nutrition',
    summarySimple:
      'Covers the Iraqi Expanded Program on Immunization (EPI), 1st-year developmental milestones red flags, and Protein-Energy Malnutrition (Marasmus vs Kwashiorkor) & Rickets.',
    keyPoints: [
      'Iraqi EPI Schedule: Birth (BCG + OPV0 + HepB); 2, 4, 6 months (Hexa/Penta + OPV + Rotavirus + PCV); 9 months (Measles + Vitamin A); 15 months (MMR); 18 months (DTP-Hib + OPV booster); 4–6 years (DTaP/OPV/MMR).',
      'Key Milestones: Social smile (6–8w), Head control (3–4m), Roll & Sit with support (6m), Sit unsupported & Stranger anxiety (7–9m), Pincer grasp (9–10m), Stand/Walk & 1–3 meaningful words (12m), Run & 2-word phrases (24m).',
      'Malnutrition: Marasmus (severe calorie deficit → extreme wasting, "old man face", alert/hungry, NO edema) vs Kwashiorkor (protein deficit → pitting edema, ascites, fatty liver, flaky paint dermatitis, "flag sign" hair, apathetic).',
      'Vitamin D Deficiency Rickets: Craniotabes, frontal bossing, rachitic rosary, widened wrists, bowed legs (genu varum), ↓PO4, ↑ALP, ↑PTH.',
    ],
    managementOrRules: [
      'WHO Severe Acute Malnutrition Stabilization: Treat Hypoglycemia, Hypothermia, Dehydration (ReSoMal, NOT regular IV unless shock!), Electrolyte imbalance & Infection FIRST—do NOT give Iron in stabilization phase!',
    ],
    examPearls: [
      'Developmental Red Flags: No head control by 4m, not sitting by 9m, not walking by 18m, no single words by 16–18m, or ANY regression of skills at any age.',
    ],
    diagramTitle: 'Iraqi EPI Immunization Chart & 1st-Year Developmental Milestones',
    diagramExplain:
      'Maps vaccine schedule from birth to school entry paired with gross motor, fine motor, and speech checkpoints.',
  },
  'peds-cardio-resp': {
    category: 'Pediatric Cardiology & Respiratory',
    summarySimple:
      'Distinguishes Left-to-Right Acyanotic Shunts (VSD, ASD, PDA) from Cyanotic Right-to-Left Defects (Tetralogy of Fallot), and differentiates viral Croup vs bacterial Epiglottitis vs Bronchiolitis.',
    keyPoints: [
      'Acyanotic Shunts (L→R): VSD (most common CHD; harsh holosystolic murmur LLSE), ASD (wide fixed split S2), PDA (continuous "machinery" murmur; Indomethacin closes, PGE1 keeps open!).',
      'Tetralogy of Fallot (PROVe): Pulmonary stenosis, RVH, Overriding aorta, VSD. "Boot-shaped heart" on CXR; Hypercyanotic "Tet spells" relieved by squatting/knee-chest posture (↑SVR forces blood into lungs!).',
      'Croup (Parainfluenza): Barking seal cough, inspiratory stridor, "Steeple sign" on neck X-ray → Oral Dexamethasone + Nebulized Epinephrine if moderate/severe.',
      'Acute Epiglottitis (H. influenzae type B): Toxic child, Tripod posture, Drooling, Muffled hot-potato voice, "Thumbprint sign" → DO NOT examine throat with tongue depressor! Secure airway in OR first + IV Ceftriaxone!',
      'Bronchiolitis (RSV <2y): Rhinorrhea → tachypnea, wheezes/crackles → Supportive O2 + nasal suction + hydration.',
    ],
    managementOrRules: [
      'Tet Spell Acute Rescue: Knee-chest position + 100% O2 + IV Morphine (calms respiratory drive/infundibular spasm) + IV Normal Saline bolus + IV Propranolol/Phenylephrine.',
    ],
    examPearls: [
      'Duct-dependent cyanotic lesions (TGA, Tricuspid Atresia, Hypoplastic Left Heart) require immediate IV Prostaglandin E1 (Alprostadil) infusion to keep PDA open!',
    ],
    diagramTitle: 'VSD/PDA vs Tetralogy of Fallot & Croup vs Epiglottitis',
    diagramExplain:
      'Compares L→R vs R→L intracardiac blood flow and pediatric upper airway radiology signs.',
  },
  'peds-gi-nephro-heme-neuro': {
    category: 'Pediatric GI, Renal, Heme & Neuro',
    summarySimple:
      'Covers Pediatric Dehydration (WHO Plan A/B/C), Pyloric Stenosis vs Intussusception, Minimal Change Nephrotic Syndrome, Kawasaki Disease, Iron Deficiency vs Thalassemia, and Febrile Seizures.',
    keyPoints: [
      'Pyloric Stenosis (2–8 weeks): Non-bilious projectile vomiting, hungry baby, hypochloremic hypokalemic metabolic alkalosis, palpable "olive" mass → US + Ramstedt pyloromyotomy after electrolyte correction!',
      'Intussusception (6m–3y): Intermittent severe screaming/drawing knees up, lethargic intervals, "Currant jelly" bloody stool, "Sausage-shaped" RUQ mass, "Target sign" US → Air/Saline enema reduction.',
      'Minimal Change Nephrotic Syndrome (2–6y): Periorbital/scrotal edema, massive proteinuria, hypoalbuminemia, hyperlipidemia → Oral Prednisolone (90% responsive; watch spontaneous peritonitis!).',
      'Kawasaki Disease (CRASH & Burn): Fever ≥5 days + Conjunctivitis (bilateral non-purulent), Rash, Adenopathy (cervical), Strawberry tongue/cracked lips, Hand/foot swelling/desquamation → IVIG + High-dose Aspirin within 10 days to prevent Coronary Artery Aneurysms!',
    ],
    managementOrRules: [
      'Simple Febrile Seizure (6m–5y, generalized <15 min, once in 24h): Reassure parents, treat fever source, NO routine LP/EEG/daily anticonvulsants needed.',
    ],
    examPearls: [
      'Bilious green vomiting in a newborn = Duodenal Atresia ("Double bubble" on AXR) or Malrotation with Midgut Volvulus (SURGICAL EMERGENCY!) until proven otherwise.',
    ],
    diagramTitle: 'WHO Dehydration Plan A/B/C & Pyloric Stenosis / Intussusception',
    diagramExplain:
      'Fluid resuscitation calculations paired with pediatric GI surgical red flags.',
  },
};
