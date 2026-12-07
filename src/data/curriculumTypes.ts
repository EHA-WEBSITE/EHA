export type CurriculumDisciplineId =
  | 'pharmacology'
  | 'english'
  | 'obgyn'
  | 'medicine'
  | 'surgery'
  | 'pediatrics'
  | 'ecg'
  | 'osce';

export type CurriculumDiagramId =
  // Pharmacology
  | 'pk_curves'
  | 'ans_receptors'
  | 'cvs_raas_bp'
  | 'diuretic_nephron'
  | 'antibiotic_targets'
  | 'coagulation_cascade'
  | 'endocrine_pancreas'
  | 'cns_synapse'
  // English
  | 'english_12_tenses'
  | 'english_sentence_tree'
  | 'english_prepositions'
  | 'english_modals_scale'
  | 'english_medical_roots'
  // OB/GYN
  | 'ob_partogram_labor'
  | 'ob_hemorrhage_placenta'
  | 'ob_preeclampsia_mgmt'
  | 'gyn_palm_coein'
  | 'ob_ctg_fetal'
  // Internal Medicine
  | 'med_acs_pathway'
  | 'med_lights_effusion'
  | 'med_abg_acidbase'
  | 'med_dka_hhs'
  | 'med_stroke_ct'
  | 'med_nephritic_nephrotic'
  // Surgery
  | 'surg_hernia_canal'
  | 'surg_burns_rule9'
  | 'surg_obstruction_radiology'
  | 'surg_atls_trauma'
  | 'surg_biliary_tree'
  // Pediatrics
  | 'peds_iraqi_epi'
  | 'peds_dehydration_who'
  | 'peds_chd_tof'
  | 'peds_jaundice_bili'
  | 'peds_croup_epiglottitis'
  // ECG
  | 'ecg_normal_grid'
  | 'ecg_axis_quadrants'
  | 'ecg_arrhythmias_atrial'
  | 'ecg_av_blocks'
  | 'ecg_bbb_marrow'
  | 'ecg_ventricular_vt_vf'
  | 'ecg_stemi_territories'
  | 'ecg_electrolytes'
  | 'ecg_hypertrophy';

export interface TopicComparison {
  title: string;
  headers: string[];
  rows: string[][];
}

export interface CurriculumTopic {
  id: string;
  titleAr: string;
  titleEn: string;
  category: string;
  summarySimple: string;
  keyPoints: string[];
  managementOrRules: string[];
  examPearls: string[];
  comparison?: TopicComparison;
  diagramId: CurriculumDiagramId;
  diagramTitle: string;
  diagramExplain: string;
  keywords: string[];
}

export interface CurriculumDiscipline {
  id: CurriculumDisciplineId;
  badgeLabel: string;
  titleAr: string;
  titleEn: string;
  subtitle: string;
  curriculumSource: string;
  quickPrompts: string[];
  topics: CurriculumTopic[];
}
