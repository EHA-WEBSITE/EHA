import React from 'react';
import {CurriculumDiagramId} from '../data/curriculumTypes';

interface Props {
  diagramId: CurriculumDiagramId;
}

function DiagramFrame({
  title,
  children,
  ecgPaper = false,
}: {
  title: string;
  children: React.ReactNode;
  ecgPaper?: boolean;
}) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 880 420"
      className="w-full h-auto rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FFFDF6]"
      role="img"
      aria-label={title}
    >
      <defs>
        <pattern id="ecgSmallGrid" width="8" height="8" patternUnits="userSpaceOnUse">
          <path d="M 8 0 L 0 0 0 8" fill="none" stroke="#FECACA" strokeWidth="0.6" />
        </pattern>
        <pattern id="ecgLargeGrid" width="40" height="40" patternUnits="userSpaceOnUse">
          <rect width="40" height="40" fill="url(#ecgSmallGrid)" />
          <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#F87171" strokeWidth="1.05" />
        </pattern>
        <marker
          id="arrowGold"
          markerWidth="8"
          markerHeight="8"
          refX="7"
          refY="3"
          orient="auto"
        >
          <path d="M0,0 L0,6 L8,3 z" fill="#8A6212" />
        </marker>
        <marker
          id="arrowBlue"
          markerWidth="8"
          markerHeight="8"
          refX="7"
          refY="3"
          orient="auto"
        >
          <path d="M0,0 L0,6 L8,3 z" fill="#1E40AF" />
        </marker>
      </defs>

      <rect
        x="0"
        y="0"
        width="880"
        height="420"
        fill={ecgPaper ? 'url(#ecgLargeGrid)' : '#FFFDF6'}
      />
      {!ecgPaper && (
        <rect x="12" y="12" width="856" height="396" rx="10" fill="#FCF8E8" stroke="#E5D9AD" strokeWidth="1.5" />
      )}
      <rect x="18" y="18" width="844" height="36" rx="6" fill="#241C0B" opacity="0.92" />
      <text
        x="440"
        y="41"
        textAnchor="middle"
        fill="#FDE68A"
        fontSize="15"
        fontWeight="700"
        fontFamily="Cairo, sans-serif"
      >
        {title}
      </text>
      {children}
    </svg>
  );
}

export function CurriculumDiagramView({diagramId}: Props) {
  switch (diagramId) {
    case 'pk_curves':
      return (
        <DiagramFrame title="Pharmacokinetics & Pharmacodynamics: Dose-Response & Therapeutic Index">
          {/* Axes */}
          <line x1="80" y1="350" x2="430" y2="350" stroke="#241C0B" strokeWidth="2.5" markerEnd="url(#arrowGold)" />
          <line x1="80" y1="350" x2="80" y2="85" stroke="#241C0B" strokeWidth="2.5" markerEnd="url(#arrowGold)" />
          <text x="255" y="382" textAnchor="middle" fill="#241C0B" fontSize="13" fontWeight="700">Log Drug Concentration / Dose</text>
          <text x="45" y="215" textAnchor="middle" fill="#241C0B" fontSize="13" fontWeight="700" transform="rotate(-90 45 215)">% Response</text>
          {/* Full Agonist */}
          <path d="M 95 342 C 150 340, 175 110, 275 110 L 410 110" fill="none" stroke="#1E40AF" strokeWidth="4" />
          <text x="315" y="98" fill="#1E40AF" fontSize="13" fontWeight="700">Full Agonist (Emax 100%)</text>
          {/* Competitive Antagonist shifts right */}
          <path d="M 155 342 C 215 340, 240 110, 345 110 L 420 110" fill="none" stroke="#B45309" strokeWidth="3.5" strokeDasharray="7 4" />
          <text x="355" y="135" fill="#B45309" fontSize="12" fontWeight="700">+ Competitive Antagonist</text>
          {/* Partial Agonist lower Emax */}
          <path d="M 95 342 C 155 340, 190 215, 290 215 L 410 215" fill="none" stroke="#047857" strokeWidth="3.5" />
          <text x="310" y="205" fill="#047857" fontSize="12" fontWeight="700">Partial Agonist (Lower Emax)</text>

          {/* Right side: Therapeutic Window */}
          <rect x="470" y="90" width="370" height="270" rx="10" fill="#FFFDF6" stroke="#D6C690" strokeWidth="1.5" />
          <text x="655" y="118" textAnchor="middle" fill="#7D5A0E" fontSize="15" fontWeight="700">Therapeutic Index = TD50 / ED50</text>
          <rect x="510" y="145" width="290" height="45" rx="6" fill="#FEE2E2" stroke="#DC2626" />
          <text x="655" y="173" textAnchor="middle" fill="#991B1B" fontSize="13" fontWeight="700">Toxic Range (Above MTC) — سمّية دوائية</text>
          <rect x="510" y="198" width="290" height="72" rx="6" fill="#DCFCE7" stroke="#16A34A" strokeWidth="2" />
          <text x="655" y="230" textAnchor="middle" fill="#065F46" fontSize="14" fontWeight="700">Therapeutic Window — النافذة العلاجية الآمنة</text>
          <text x="655" y="252" textAnchor="middle" fill="#065F46" fontSize="12">Narrow TI: Warfarin, Digoxin, Lithium, Aminoglycosides</text>
          <rect x="510" y="278" width="290" height="45" rx="6" fill="#F3F4F6" stroke="#9CA3AF" />
          <text x="655" y="305" textAnchor="middle" fill="#374151" fontSize="13" fontWeight="700">Sub-therapeutic (Below MEC) — بدون فعالية</text>
        </DiagramFrame>
      );

    case 'ans_receptors':
      return (
        <DiagramFrame title="Autonomic Receptors Map: Sympathetic (α/β) vs Parasympathetic (M/N)">
          {/* Sympathetic Column */}
          <rect x="35" y="75" width="390" height="315" rx="10" fill="#FFF7ED" stroke="#F59E0B" strokeWidth="1.5" />
          <text x="230" y="102" textAnchor="middle" fill="#B45309" fontSize="16" fontWeight="700">Sympathetic (Fight or Flight — NE / Epi)</text>
          <rect x="55" y="120" width="350" height="58" rx="8" fill="#FFFFFF" stroke="#FCD34D" />
          <text x="70" y="145" fill="#92400E" fontSize="14" fontWeight="700">α1 (Gq): Vasoconstriction (↑BP), Mydriasis, Sphincter contraction</text>
          <text x="70" y="166" fill="#5C4B24" fontSize="12">Agonist: Phenylephrine | Blocker: Prazosin, Tamsulosin (α1A)</text>

          <rect x="55" y="188" width="350" height="58" rx="8" fill="#FFFFFF" stroke="#FCD34D" />
          <text x="70" y="213" fill="#92400E" fontSize="14" fontWeight="700">β1 (Gs): ↑Heart Rate, ↑Contractility, ↑Renin release</text>
          <text x="70" y="234" fill="#5C4B24" fontSize="12">Agonist: Dobutamine | Selective Blocker: Metoprolol, Bisoprolol</text>

          <rect x="55" y="256" width="350" height="58" rx="8" fill="#FFFFFF" stroke="#FCD34D" />
          <text x="70" y="281" fill="#92400E" fontSize="14" fontWeight="700">β2 (Gs): Bronchodilation, Uterine relaxation, ↑K+ uptake</text>
          <text x="70" y="302" fill="#5C4B24" fontSize="12">Agonist: Salbutamol, Terbutaline (Asthma & Tocolysis)</text>

          <text x="230" y="348" textAnchor="middle" fill="#991B1B" fontSize="13" fontWeight="700">⚠ Propranolol (non-selective β1+β2) contraindicated in Asthma!</text>
          <text x="230" y="370" textAnchor="middle" fill="#5C4B24" fontSize="12">Anaphylaxis First-Line: Epinephrine IM (α1 + β1 + β2)</text>

          {/* Parasympathetic Column */}
          <rect x="455" y="75" width="390" height="315" rx="10" fill="#ECFDF5" stroke="#10B981" strokeWidth="1.5" />
          <text x="650" y="102" textAnchor="middle" fill="#065F46" fontSize="16" fontWeight="700">Parasympathetic (Rest & Digest — ACh)</text>
          <rect x="475" y="120" width="350" height="65" rx="8" fill="#FFFFFF" stroke="#6EE7B7" />
          <text x="490" y="145" fill="#065F46" fontSize="14" fontWeight="700">M2 (Gi): ↓SA & AV node firing (Bradycardia)</text>
          <text x="490" y="168" fill="#047857" fontSize="12">Antagonist Atropine treats Symptomatic Bradycardia</text>

          <rect x="475" y="195" width="350" height="82" rx="8" fill="#FFFFFF" stroke="#6EE7B7" />
          <text x="490" y="220" fill="#065F46" fontSize="14" fontWeight="700">M3 (Gq): DUMBBELSS Activation</text>
          <text x="490" y="241" fill="#374151" fontSize="12">Diarrhea, Urination, Miosis (Pilocarpine), Bronchoconstriction,</text>
          <text x="490" y="261" fill="#374151" fontSize="12">Exocrine secretions, Sweating (M3 sympathetic cholinergic!)</text>

          <rect x="475" y="288" width="350" height="84" rx="8" fill="#FEF2F2" stroke="#FCA5A5" />
          <text x="650" y="314" textAnchor="middle" fill="#991B1B" fontSize="13" fontWeight="700">Organophosphate Poisoning Antidotes:</text>
          <text x="650" y="336" textAnchor="middle" fill="#241C0B" fontSize="13">1. Atropine (blocks Muscarinic excess until lungs clear)</text>
          <text x="650" y="356" textAnchor="middle" fill="#241C0B" fontSize="13">2. Pralidoxime 2-PAM (regenerates AChE at Nicotinic NMJ)</text>
        </DiagramFrame>
      );

    case 'cvs_raas_bp':
      return (
        <DiagramFrame title="RAAS Pathway & Antihypertensive Sites of Action">
          <rect x="45" y="95" width="170" height="65" rx="8" fill="#FFFDF6" stroke="#9E7316" strokeWidth="2" />
          <text x="130" y="124" textAnchor="middle" fill="#241C0B" fontSize="14" fontWeight="700">Renin (Kidney JGA)</text>
          <text x="130" y="145" textAnchor="middle" fill="#B45309" fontSize="12">Blocked by β-blockers</text>
          <line x1="215" y1="128" x2="295" y2="128" stroke="#8A6212" strokeWidth="2.5" markerEnd="url(#arrowGold)" />

          <rect x="300" y="95" width="180" height="65" rx="8" fill="#FFFDF6" stroke="#1E40AF" strokeWidth="2" />
          <text x="390" y="124" textAnchor="middle" fill="#1E40AF" fontSize="14" fontWeight="700">Angiotensin I</text>
          <text x="390" y="145" textAnchor="middle" fill="#5C4B24" fontSize="12">+ Bradykinin</text>
          <line x1="480" y1="128" x2="575" y2="128" stroke="#1E40AF" strokeWidth="2.5" markerEnd="url(#arrowBlue)" />
          <rect x="488" y="82" width="84" height="32" rx="6" fill="#FEE2E2" stroke="#DC2626" />
          <text x="530" y="103" textAnchor="middle" fill="#991B1B" fontSize="12" fontWeight="700">ACEi (-pril)</text>

          <rect x="580" y="95" width="255" height="65" rx="8" fill="#EFF6FF" stroke="#1E40AF" strokeWidth="2" />
          <text x="707" y="124" textAnchor="middle" fill="#1E40AF" fontSize="14" fontWeight="700">Angiotensin II (via ACE)</text>
          <text x="707" y="145" textAnchor="middle" fill="#991B1B" fontSize="12">Blocked at AT1 by ARBs (-sartan)</text>

          {/* Downstream */}
          <line x1="707" y1="160" x2="707" y2="220" stroke="#1E40AF" strokeWidth="2.5" markerEnd="url(#arrowBlue)" />
          <rect x="470" y="225" width="365" height="150" rx="10" fill="#FFFFFF" stroke="#D6C690" strokeWidth="1.5" />
          <text x="652" y="252" textAnchor="middle" fill="#7D5A0E" fontSize="14" fontWeight="700">Effects Blocked by ACEi / ARBs / MRA:</text>
          <text x="490" y="280" fill="#241C0B" fontSize="13">• Efferent arteriole constriction (protects diabetic kidney)</text>
          <text x="490" y="305" fill="#241C0B" fontSize="13">• Aldosterone Na+/H2O retention (blocked by Spironolactone)</text>
          <text x="490" y="330" fill="#991B1B" fontSize="13" fontWeight="700">• ACEi Cough/Angioedema: due to excess Bradykinin → Switch to ARB</text>
          <text x="490" y="354" fill="#991B1B" fontSize="12">Contra: Pregnancy, Bilateral RAS, Hyperkalemia</text>

          <rect x="45" y="205" width="385" height="170" rx="10" fill="#ECFDF5" stroke="#10B981" strokeWidth="1.5" />
          <text x="237" y="234" textAnchor="middle" fill="#065F46" fontSize="15" fontWeight="700">4 Pillars Decreasing Mortality in HFrEF</text>
          <text x="65" y="264" fill="#241C0B" fontSize="13">1. ARNI (Sacubitril/Valsartan) or ACEi / ARB</text>
          <text x="65" y="290" fill="#241C0B" fontSize="13">2. Evidence-based Beta Blocker (Carvedilol, Bisoprolol)</text>
          <text x="65" y="316" fill="#241C0B" fontSize="13">3. MRA (Spironolactone / Eplerenone)</text>
          <text x="65" y="342" fill="#241C0B" fontSize="13">4. SGLT2 Inhibitor (Dapagliflozin / Empagliflozin)</text>
          <text x="65" y="364" fill="#047857" fontSize="12" fontWeight="700">+ Furosemide for symptom relief (edema/congestion)</text>
        </DiagramFrame>
      );

    case 'diuretic_nephron':
      return (
        <DiagramFrame title="Nephron Map: 5 Diuretic Classes & Electrolyte Effects">
          {/* Nephron Tube Schematic */}
          <path d="M 85 170 C 45 170, 45 250, 95 250 L 210 250 L 240 355 L 360 355 L 395 160 L 630 160 L 680 355" fill="none" stroke="#D97706" strokeWidth="18" strokeLinecap="round" strokeLinejoin="round" opacity="0.28" />
          <path d="M 85 170 C 45 170, 45 250, 95 250 L 210 250 L 240 355 L 360 355 L 395 160 L 630 160 L 680 355" fill="none" stroke="#9E7316" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />

          <rect x="65" y="90" width="180" height="72" rx="8" fill="#FFFFFF" stroke="#1E40AF" />
          <text x="155" y="114" textAnchor="middle" fill="#1E40AF" fontSize="13" fontWeight="700">1. PCT: Acetazolamide & Mannitol</text>
          <text x="155" y="134" textAnchor="middle" fill="#374151" fontSize="11">CA inhibitor → Metabolic Acidosis</text>
          <text x="155" y="150" textAnchor="middle" fill="#374151" fontSize="11">Mannitol → ↓ICP / ↓IOP</text>

          <rect x="200" y="280" width="215" height="90" rx="8" fill="#FEE2E2" stroke="#DC2626" />
          <text x="307" y="304" textAnchor="middle" fill="#991B1B" fontSize="13" fontWeight="700">2. Thick Ascending Loop: Furosemide</text>
          <text x="307" y="324" textAnchor="middle" fill="#241C0B" fontSize="11">Blocks Na⁺/K⁺/2Cl⁻ cotransporter</text>
          <text x="307" y="342" textAnchor="middle" fill="#991B1B" fontSize="11" fontWeight="700">Loops LOSE Ca²⁺, ↓K⁺, Ototoxicity</text>
          <text x="307" y="358" textAnchor="middle" fill="#374151" fontSize="11">Most potent diuretic (Pulm Edema)</text>

          <rect x="405" y="85" width="215" height="80" rx="8" fill="#ECFDF5" stroke="#059669" />
          <text x="512" y="108" textAnchor="middle" fill="#065F46" fontSize="13" fontWeight="700">3. Early DCT: Thiazides (HCTZ)</text>
          <text x="512" y="128" textAnchor="middle" fill="#241C0B" fontSize="11">Blocks Na⁺/Cl⁻ → SAVES Ca²⁺ (↑Ca²⁺)</text>
          <text x="512" y="146" textAnchor="middle" fill="#374151" fontSize="11">HyperGLUC: Glucose, Lipids, Uric acid, Ca</text>

          <rect x="645" y="185" width="205" height="105" rx="8" fill="#F5F3FF" stroke="#6D28D9" />
          <text x="747" y="209" textAnchor="middle" fill="#5B21B6" fontSize="13" fontWeight="700">4. Collecting Duct: K⁺-Sparing</text>
          <text x="747" y="229" textAnchor="middle" fill="#241C0B" fontSize="11">Spironolactone (Aldosterone block)</text>
          <text x="747" y="247" textAnchor="middle" fill="#241C0B" fontSize="11">Amiloride (ENaC block)</text>
          <text x="747" y="268" textAnchor="middle" fill="#991B1B" fontSize="11" fontWeight="700">↑K⁺ (Hyperkalemia) + Gynecomastia</text>
        </DiagramFrame>
      );

    case 'antibiotic_targets':
      return (
        <DiagramFrame title="Bacterial Cell Targets of Major Antibiotic Classes">
          <rect x="70" y="82" width="740" height="305" rx="45" fill="#FEF3C7" stroke="#9E7316" strokeWidth="4" strokeDasharray="10 4" />
          <rect x="92" y="104" width="696" height="261" rx="34" fill="#FFFDF6" stroke="#D97706" strokeWidth="2" />
          <text x="440" y="98" textAnchor="middle" fill="#7D5A0E" fontSize="12" fontWeight="700">BACTERIAL CELL WALL (Peptidoglycan Synthesis)</text>

          <rect x="115" y="125" width="210" height="108" rx="10" fill="#EFF6FF" stroke="#1E40AF" />
          <text x="220" y="148" textAnchor="middle" fill="#1E40AF" fontSize="13" fontWeight="700">Cell Wall Inhibitors (Bactericidal)</text>
          <text x="128" y="170" fill="#241C0B" fontSize="12">• Penicillins (Pip-Tazo → Pseud.)</text>
          <text x="128" y="190" fill="#241C0B" fontSize="12">• Cephalosporins (Ceftriaxone/Cefepime)</text>
          <text x="128" y="210" fill="#241C0B" fontSize="12">• Carbapenems & Vancomycin (MRSA)</text>

          <rect x="345" y="125" width="210" height="108" rx="10" fill="#ECFDF5" stroke="#059669" />
          <text x="450" y="148" textAnchor="middle" fill="#065F46" fontSize="13" fontWeight="700">30S Ribosome Inhibitors</text>
          <text x="358" y="172" fill="#241C0B" fontSize="12">• Aminoglycosides (Gentamicin —</text>
          <text x="366" y="190" fill="#047857" fontSize="11">Bactericidal, O2-dependent G-)</text>
          <text x="358" y="212" fill="#241C0B" fontSize="12">• Tetracyclines (Doxycycline)</text>

          <rect x="575" y="125" width="195" height="108" rx="10" fill="#FFF1F2" stroke="#BE123C" />
          <text x="672" y="148" textAnchor="middle" fill="#9F1239" fontSize="13" fontWeight="700">50S Ribosome Inhibitors</text>
          <text x="588" y="170" fill="#241C0B" fontSize="12">• Macrolides (Azithromycin)</text>
          <text x="588" y="190" fill="#241C0B" fontSize="12">• Clindamycin (Anaerobes above)</text>
          <text x="588" y="210" fill="#241C0B" fontSize="12">• Linezolid (VRE/MRSA) & Chloram.</text>

          <rect x="115" y="248" width="310" height="96" rx="10" fill="#F5F3FF" stroke="#6D28D9" />
          <text x="270" y="272" textAnchor="middle" fill="#5B21B6" fontSize="13" fontWeight="700">DNA Gyrase / Nucleic Acid Synthesis</text>
          <text x="130" y="294" fill="#241C0B" fontSize="12">• Fluoroquinolones (Cipro/Levo): DNA Gyrase</text>
          <text x="130" y="314" fill="#241C0B" fontSize="12">• Metronidazole: DNA breaks in Anaerobes</text>
          <text x="130" y="333" fill="#241C0B" fontSize="12">• Rifampin: RNA Polymerase (Orange tears)</text>

          <rect x="445" y="248" width="325" height="96" rx="10" fill="#FFFBEB" stroke="#D97706" />
          <text x="607" y="272" textAnchor="middle" fill="#92400E" fontSize="13" fontWeight="700">Folic Acid Synthesis Pathway</text>
          <text x="460" y="296" fill="#241C0B" fontSize="12">PABA → DHF (Blocked by Sulfamethoxazole)</text>
          <text x="460" y="316" fill="#241C0B" fontSize="12">DHF → THF (Blocked by Trimethoprim)</text>
          <text x="460" y="334" fill="#065F46" fontSize="11" fontWeight="700">Together (TMP-SMX): Sequential synergistic block!</text>
        </DiagramFrame>
      );

    case 'coagulation_cascade':
      return (
        <DiagramFrame title="Coagulation Cascade & Anticoagulant / Antidote Targets">
          <rect x="45" y="88" width="230" height="82" rx="8" fill="#EFF6FF" stroke="#1E40AF" />
          <text x="160" y="114" textAnchor="middle" fill="#1E40AF" fontSize="14" fontWeight="700">Intrinsic Pathway (aPTT)</text>
          <text x="160" y="136" textAnchor="middle" fill="#241C0B" fontSize="12">Factors XII → XI → IX → VIII</text>
          <text x="160" y="156" textAnchor="middle" fill="#991B1B" fontSize="12" fontWeight="700">Monitored for UFH (Heparin)</text>

          <rect x="605" y="88" width="230" height="82" rx="8" fill="#FEF3C7" stroke="#D97706" />
          <text x="720" y="114" textAnchor="middle" fill="#92400E" fontSize="14" fontWeight="700">Extrinsic Pathway (PT / INR)</text>
          <text x="720" y="136" textAnchor="middle" fill="#241C0B" fontSize="12">Tissue Factor + Factor VII</text>
          <text x="720" y="156" textAnchor="middle" fill="#991B1B" fontSize="12" fontWeight="700">Warfarin stops Vit K (2, 7, 9, 10)</text>

          <line x1="275" y1="145" x2="365" y2="195" stroke="#1E40AF" strokeWidth="2.5" markerEnd="url(#arrowBlue)" />
          <line x1="605" y1="145" x2="515" y2="195" stroke="#8A6212" strokeWidth="2.5" markerEnd="url(#arrowGold)" />

          <rect x="315" y="185" width="250" height="65" rx="8" fill="#ECFDF5" stroke="#059669" strokeWidth="2" />
          <text x="440" y="212" textAnchor="middle" fill="#065F46" fontSize="15" fontWeight="700">Factor Xa → Thrombin (IIa)</text>
          <text x="440" y="234" textAnchor="middle" fill="#241C0B" fontSize="12">Xa blockers: Apixaban, Rivaroxaban, LMWH</text>

          <line x1="440" y1="250" x2="440" y2="282" stroke="#8A6212" strokeWidth="2.5" markerEnd="url(#arrowGold)" />

          <rect x="260" y="286" width="360" height="96" rx="8" fill="#FFF1F2" stroke="#DC2626" />
          <text x="440" y="311" textAnchor="middle" fill="#991B1B" fontSize="14" fontWeight="700">Fibrinogen → Stable Fibrin Clot (tPA dissolves via Plasmin)</text>
          <text x="440" y="335" textAnchor="middle" fill="#241C0B" fontSize="12">Antidotes: UFH → Protamine | Warfarin → Vit K + 4F-PCC</text>
          <text x="440" y="356" textAnchor="middle" fill="#241C0B" fontSize="12">Dabigatran → Idarucizumab | Xa inhibitors → Andexanet alfa</text>
          <text x="440" y="374" textAnchor="middle" fill="#065F46" fontSize="11" fontWeight="700">Antiplatelets: Aspirin (COX-1) + Clopidogrel/Ticagrelor (P2Y12)</text>
        </DiagramFrame>
      );

    case 'endocrine_pancreas':
      return (
        <DiagramFrame title="Insulin Action Time-Course & Oral Antidiabetic Targets">
          <line x1="65" y1="290" x2="500" y2="290" stroke="#241C0B" strokeWidth="2" markerEnd="url(#arrowGold)" />
          <line x1="65" y1="290" x2="65" y2="90" stroke="#241C0B" strokeWidth="2" markerEnd="url(#arrowGold)" />
          <text x="280" y="320" textAnchor="middle" fill="#241C0B" fontSize="12" fontWeight="700">Hours After Injection (0 → 24h)</text>

          <path d="M 70 288 C 85 110, 120 110, 155 288" fill="none" stroke="#DC2626" strokeWidth="3.5" />
          <text x="115" y="105" fill="#DC2626" fontSize="11" fontWeight="700">Rapid (Lispro/Aspart)</text>

          <path d="M 75 288 C 115 140, 175 140, 235 288" fill="none" stroke="#D97706" strokeWidth="3.5" />
          <text x="180" y="140" fill="#B45309" fontSize="11" fontWeight="700">Regular (Short / IV DKA)</text>

          <path d="M 95 288 C 175 180, 270 180, 360 288" fill="none" stroke="#1E40AF" strokeWidth="3" strokeDasharray="6 3" />
          <text x="275" y="178" fill="#1E40AF" fontSize="11" fontWeight="700">NPH (Peak 4-10h)</text>

          <path d="M 75 288 L 105 245 L 485 245" fill="none" stroke="#059669" strokeWidth="3.5" />
          <text x="380" y="236" fill="#065F46" fontSize="11" fontWeight="700">Basal Glargine / Detemir (Peakless 24h)</text>

          <rect x="520" y="88" width="320" height="290" rx="10" fill="#FFFFFF" stroke="#D6C690" />
          <text x="680" y="114" textAnchor="middle" fill="#7D5A0E" fontSize="14" fontWeight="700">Oral / Injectable Diabetes Agents</text>
          <text x="535" y="144" fill="#241C0B" fontSize="12">• Metformin: ↓Liver gluconeogenesis (First-line)</text>
          <text x="535" y="170" fill="#065F46" fontSize="12">• SGLT2i (-flozin): ↑Urine glucose (Cardiorenal!)</text>
          <text x="535" y="196" fill="#1E40AF" fontSize="12">• GLP-1 RA (-glutide): ↑Insulin, ↓Weight, ↑Satiety</text>
          <text x="535" y="222" fill="#991B1B" fontSize="12">• Sulfonylureas: ↑Insulin release (Hypoglycemia)</text>
          <line x1="535" y1="242" x2="820" y2="242" stroke="#E5D9AD" />
          <text x="680" y="268" textAnchor="middle" fill="#7D5A0E" fontSize="13" fontWeight="700">Thyroid Storm Order:</text>
          <text x="535" y="294" fill="#241C0B" fontSize="12">1. Propranolol (controls HR + peripheral T4→T3)</text>
          <text x="535" y="316" fill="#241C0B" fontSize="12">2. PTU (preferred 1st trimester & storm)</text>
          <text x="535" y="338" fill="#241C0B" fontSize="12">3. Lugol&apos;s Iodine (1h AFTER PTU) + Steroids</text>
        </DiagramFrame>
      );

    case 'cns_synapse':
      return (
        <DiagramFrame title="CNS Neurotransmitters, Antiepileptics & Antidotes Summary">
          <rect x="40" y="82" width="380" height="145" rx="10" fill="#EFF6FF" stroke="#1E40AF" />
          <text x="230" y="108" textAnchor="middle" fill="#1E40AF" fontSize="14" fontWeight="700">GABA-A Inhibition vs Na+/Ca2+ Channels</text>
          <text x="58" y="134" fill="#241C0B" fontSize="12">• Benzodiazepines: ↑Frequency of Cl⁻ opening (Flumazenil)</text>
          <text x="58" y="156" fill="#241C0B" fontSize="12">• Barbiturates: ↑Duration of Cl⁻ opening</text>
          <text x="58" y="178" fill="#241C0B" fontSize="12">• Na⁺ Blockers: Phenytoin, Carbamazepine, Lamotrigine</text>
          <text x="58" y="200" fill="#241C0B" fontSize="12">• Absence Seizures (3Hz spike): Ethosuximide (T-type Ca²⁺)</text>

          <rect x="445" y="82" width="395" height="145" rx="10" fill="#FFF1F2" stroke="#BE123C" />
          <text x="642" y="108" textAnchor="middle" fill="#9F1239" fontSize="14" fontWeight="700">Serotonin, Opioids & Pain</text>
          <text x="462" y="134" fill="#241C0B" fontSize="12">• SSRIs block SERT reuptake → Serotonin Syndrome risk</text>
          <text x="462" y="156" fill="#241C0B" fontSize="12">  (Hyperthermia, Clonus, Rigidity → Cyproheptadine)</text>
          <text x="462" y="178" fill="#241C0B" fontSize="12">• Opioids (μ): Analgesia, Miosis, ↓RR → Antidote Naloxone</text>
          <text x="462" y="200" fill="#241C0B" fontSize="12">• Paracetamol Overdose → NAC (replenishes Glutathione)</text>

          <rect x="40" y="242" width="800" height="140" rx="10" fill="#FFFFFF" stroke="#9E7316" />
          <text x="440" y="268" textAnchor="middle" fill="#7D5A0E" fontSize="15" fontWeight="700">High-Yield Emergency Antidotes Table (جدول الترياقات الذهبي)</text>
          <text x="65" y="298" fill="#241C0B" fontSize="12.5">• Iron → Deferoxamine   |   • Beta Blocker → Glucagon   |   • TCAs (Wide QRS) → NaHCO3</text>
          <text x="65" y="324" fill="#241C0B" fontSize="12.5">• Digoxin → Digibind   |   • Methanol / Ethylene Glycol → Fomepizole   |   • CO → 100% O2</text>
          <text x="65" y="350" fill="#241C0B" fontSize="12.5">• Cyanide → Hydroxocobalamin   |   • MgSO4 Toxicity → Calcium Gluconate   |   • Lead → EDTA/Succimer</text>
        </DiagramFrame>
      );

    case 'english_12_tenses':
      return (
        <DiagramFrame title="Timeline of All 12 English Tenses (خط الزمن المبسط)">
          <line x1="60" y1="205" x2="820" y2="205" stroke="#241C0B" strokeWidth="3.5" markerEnd="url(#arrowGold)" />
          <line x1="440" y1="85" x2="440" y2="380" stroke="#DC2626" strokeWidth="2.5" strokeDasharray="6 4" />
          <text x="440" y="76" textAnchor="middle" fill="#DC2626" fontSize="13" fontWeight="700">NOW (الآن)</text>

          {/* Past */}
          <rect x="45" y="95" width="235" height="90" rx="8" fill="#EFF6FF" stroke="#1E40AF" />
          <text x="162" y="118" textAnchor="middle" fill="#1E40AF" fontSize="14" fontWeight="700">PAST (الماضي)</text>
          <text x="58" y="140" fill="#241C0B" fontSize="11.5">• Simple: V2 (worked yesterday)</text>
          <text x="58" y="158" fill="#241C0B" fontSize="11.5">• Cont: was/were + V-ing</text>
          <text x="58" y="176" fill="#241C0B" fontSize="11.5">• Perfect: had + V3 (الأقدم بالماضي)</text>

          {/* Present */}
          <rect x="305" y="232" width="270" height="135" rx="8" fill="#ECFDF5" stroke="#059669" />
          <text x="440" y="255" textAnchor="middle" fill="#065F46" fontSize="14" fontWeight="700">PRESENT (الحاضر)</text>
          <text x="318" y="278" fill="#241C0B" fontSize="11.5">• Simple: V1 / V+s (حقائق وعادات)</text>
          <text x="318" y="298" fill="#241C0B" fontSize="11.5">• Continuous: am/is/are + V-ing (الآن)</text>
          <text x="318" y="318" fill="#065F46" fontSize="11.5" fontWeight="700">• Perfect: have/has + V3 (ماضٍ أثره الآن)</text>
          <text x="318" y="338" fill="#241C0B" fontSize="11.5">• Perf Cont: have been + V-ing (for/since)</text>

          {/* Future */}
          <rect x="595" y="95" width="245" height="90" rx="8" fill="#FEF3C7" stroke="#D97706" />
          <text x="717" y="118" textAnchor="middle" fill="#92400E" fontSize="14" fontWeight="700">FUTURE (المستقبل)</text>
          <text x="608" y="140" fill="#241C0B" fontSize="11.5">• Simple: will + V1 / going to</text>
          <text x="608" y="158" fill="#241C0B" fontSize="11.5">• Cont: will be + V-ing</text>
          <text x="608" y="176" fill="#241C0B" fontSize="11.5">• Perfect: will have + V3 (قبل وقت محدد)</text>

          {/* Bridge Arrow for Present Perfect */}
          <path d="M 220 205 Q 330 140 438 202" fill="none" stroke="#059669" strokeWidth="3" markerEnd="url(#arrowGold)" />
          <text x="330" y="156" textAnchor="middle" fill="#065F46" fontSize="11.5" fontWeight="700">Present Perfect connects Past → Now</text>
        </DiagramFrame>
      );

    case 'english_sentence_tree':
      return (
        <DiagramFrame title="English Sentence Structure & Active → Passive Transformation">
          <rect x="50" y="90" width="175" height="70" rx="8" fill="#EFF6FF" stroke="#1E40AF" strokeWidth="2" />
          <text x="137" y="120" textAnchor="middle" fill="#1E40AF" fontSize="14" fontWeight="700">Subject (الفاعل)</text>
          <text x="137" y="142" textAnchor="middle" fill="#241C0B" fontSize="13">The doctor</text>

          <rect x="250" y="90" width="175" height="70" rx="8" fill="#ECFDF5" stroke="#059669" strokeWidth="2" />
          <text x="337" y="120" textAnchor="middle" fill="#065F46" fontSize="14" fontWeight="700">Verb (الفعل)</text>
          <text x="337" y="142" textAnchor="middle" fill="#241C0B" fontSize="13">examined</text>

          <rect x="450" y="90" width="185" height="70" rx="8" fill="#FEF3C7" stroke="#D97706" strokeWidth="2" />
          <text x="542" y="120" textAnchor="middle" fill="#92400E" fontSize="14" fontWeight="700">Object (المفعول به)</text>
          <text x="542" y="142" textAnchor="middle" fill="#241C0B" fontSize="13">the patient</text>

          <rect x="660" y="90" width="170" height="70" rx="8" fill="#F5F3FF" stroke="#6D28D9" strokeWidth="2" />
          <text x="745" y="120" textAnchor="middle" fill="#5B21B6" fontSize="14" fontWeight="700">Place + Time</text>
          <text x="745" y="142" textAnchor="middle" fill="#241C0B" fontSize="13">in the ward today.</text>

          {/* Passive Conversion */}
          <path d="M 542 165 C 542 220, 140 190, 140 245" fill="none" stroke="#B45309" strokeWidth="3" strokeDasharray="6 3" markerEnd="url(#arrowGold)" />
          <rect x="50" y="250" width="780" height="125" rx="10" fill="#FFFFFF" stroke="#9E7316" strokeWidth="1.5" />
          <text x="440" y="278" textAnchor="middle" fill="#7D5A0E" fontSize="15" fontWeight="700">Passive Voice (المبني للمجهول) = Object + (be) + V3 + (by Subject)</text>
          <text x="440" y="308" textAnchor="middle" fill="#065F46" fontSize="16" fontWeight="700">
            &ldquo;The patient was examined by the doctor in the ward today.&rdquo;
          </text>
          <text x="440" y="338" textAnchor="middle" fill="#5C4B24" fontSize="13">
            الأزمنة الأربعة للشرطية: Type 0 (حقائق) | Type 1 (ممكن) | Type 2 (If + V2, would + V1) | Type 3 (If + had V3, would have V3)
          </text>
        </DiagramFrame>
      );

    case 'english_prepositions':
      return (
        <DiagramFrame title="Prepositions Pyramid (IN / ON / AT) & Spatial Relations">
          {/* Inverted Pyramid */}
          <polygon points="80,95 410,95 345,175 145,175" fill="#EFF6FF" stroke="#1E40AF" strokeWidth="2" />
          <text x="245" y="125" textAnchor="middle" fill="#1E40AF" fontSize="15" fontWeight="700">IN (الأوسع)</text>
          <text x="245" y="148" textAnchor="middle" fill="#241C0B" fontSize="12">Years, Months, Seasons, Cities, Rooms</text>

          <polygon points="145,180 345,180 295,258 195,258" fill="#ECFDF5" stroke="#059669" strokeWidth="2" />
          <text x="245" y="210" textAnchor="middle" fill="#065F46" fontSize="15" fontWeight="700">ON (الأوسط)</text>
          <text x="245" y="232" textAnchor="middle" fill="#241C0B" fontSize="12">Days, Dates, Surfaces, Streets</text>

          <polygon points="195,263 295,263 245,342" fill="#FEF3C7" stroke="#D97706" strokeWidth="2" />
          <text x="245" y="294" textAnchor="middle" fill="#92400E" fontSize="14" fontWeight="700">AT (الأدق)</text>
          <text x="245" y="314" textAnchor="middle" fill="#241C0B" fontSize="11">Exact Time, Points</text>

          {/* Right side: Spatial boxes */}
          <rect x="455" y="95" width="380" height="275" rx="10" fill="#FFFFFF" stroke="#D6C690" />
          <text x="645" y="124" textAnchor="middle" fill="#7D5A0E" fontSize="15" fontWeight="700">Spatial Prepositions & Modals Scale</text>
          {/* Box diagrams */}
          <rect x="490" y="150" width="60" height="45" fill="none" stroke="#241C0B" strokeWidth="2" />
          <circle cx="520" cy="172" r="10" fill="#1E40AF" />
          <text x="520" y="215" textAnchor="middle" fill="#241C0B" fontSize="12" fontWeight="700">IN (داخل)</text>

          <rect x="605" y="160" width="65" height="35" fill="none" stroke="#241C0B" strokeWidth="2" />
          <circle cx="637" cy="148" r="10" fill="#059669" />
          <text x="637" y="215" textAnchor="middle" fill="#241C0B" fontSize="12" fontWeight="700">ON (فوق ملامس)</text>

          <circle cx="755" cy="172" r="7" fill="#D97706" />
          <rect x="730" y="148" width="50" height="48" fill="none" stroke="#9CA3AF" strokeDasharray="3 3" />
          <text x="755" y="215" textAnchor="middle" fill="#241C0B" fontSize="12" fontWeight="700">AT (نقطة)</text>

          <line x1="480" y1="240" x2="810" y2="240" stroke="#E5D9AD" />
          <text x="645" y="268" textAnchor="middle" fill="#991B1B" fontSize="13" fontWeight="700">Modal Verbs (+ Base Verb V1)</text>
          <text x="480" y="294" fill="#241C0B" fontSize="12">100% Must / Have to (إلزام واستنتاج مؤكد)</text>
          <text x="480" y="316" fill="#241C0B" fontSize="12">75% Should / Ought to (نصيحة واجب)</text>
          <text x="480" y="338" fill="#241C0B" fontSize="12">50% May / Might / Could (احتمال وقدرة)</text>
        </DiagramFrame>
      );

    case 'english_medical_roots':
      return (
        <DiagramFrame title="Anatomy of a Medical Word: Prefix + Root + Suffix">
          <rect x="55" y="100" width="230" height="100" rx="10" fill="#EFF6FF" stroke="#1E40AF" strokeWidth="2" />
          <text x="170" y="128" textAnchor="middle" fill="#1E40AF" fontSize="15" fontWeight="700">PREFIX (البادئة)</text>
          <text x="170" y="155" textAnchor="middle" fill="#241C0B" fontSize="18" fontWeight="700">Peri-</text>
          <text x="170" y="180" textAnchor="middle" fill="#5C4B24" fontSize="12">حول / محيط بـ (Brady-, Hyper-, Dys-)</text>

          <text x="307" y="158" textAnchor="middle" fill="#8A6212" fontSize="24" fontWeight="700">+</text>

          <rect x="330" y="100" width="220" height="100" rx="10" fill="#ECFDF5" stroke="#059669" strokeWidth="2" />
          <text x="440" y="128" textAnchor="middle" fill="#065F46" fontSize="15" fontWeight="700">ROOT (جذر العضو)</text>
          <text x="440" y="155" textAnchor="middle" fill="#241C0B" fontSize="18" fontWeight="700">cardi</text>
          <text x="440" y="180" textAnchor="middle" fill="#5C4B24" fontSize="12">القلب (Hepat/o, Nephr/o, Pneum/o)</text>

          <text x="572" y="158" textAnchor="middle" fill="#8A6212" fontSize="24" fontWeight="700">+</text>

          <rect x="595" y="100" width="230" height="100" rx="10" fill="#FFF1F2" stroke="#BE123C" strokeWidth="2" />
          <text x="710" y="128" textAnchor="middle" fill="#9F1239" fontSize="15" fontWeight="700">SUFFIX (اللاحقة)</text>
          <text x="710" y="155" textAnchor="middle" fill="#241C0B" fontSize="18" fontWeight="700">-itis</text>
          <text x="710" y="180" textAnchor="middle" fill="#5C4B24" fontSize="12">التهاب (-ectomy, -megaly, -algia)</text>

          <rect x="110" y="232" width="660" height="140" rx="10" fill="#FFFFFF" stroke="#9E7316" />
          <text x="440" y="262" textAnchor="middle" fill="#7D5A0E" fontSize="17" fontWeight="700">
            Pericarditis = التهاب غلاف القلب المحيطي (يُقرأ المعنى من النهاية للبداية)
          </text>
          <text x="440" y="295" textAnchor="middle" fill="#241C0B" fontSize="13">
            • Appendectomy = استئصال الزائدة  |  • Hepatomegaly = تضخم الكبد  |  • Bradycardia = بطء نبض القلب
          </text>
          <text x="440" y="322" textAnchor="middle" fill="#241C0B" fontSize="13">
            • Dyspnea = ضيق تنفس  |  • Hypoglycemia = انخفاض سكر الدم  |  • Nephrolithiasis = حصاة الكلية
          </text>
        </DiagramFrame>
      );

    case 'ecg_normal_grid':
      return (
        <DiagramFrame title="ECG Millimeter Grid, Normal P-QRS-T Waves & Intervals" ecgPaper>
          <rect x="35" y="64" width="810" height="232" rx="8" fill="#FFFFFF" fillOpacity="0.82" stroke="#E11D48" strokeWidth="1.2" />
          {/* Isoelectric baseline and crisp P-QRS-T */}
          <path
            d="M 55 200 L 140 200 Q 165 170 190 200 L 230 200 L 245 218 L 265 92 L 285 232 L 300 200 L 360 200 Q 405 148 450 200 L 485 200 Q 505 186 525 200 L 610 200 Q 635 170 660 200 L 700 200 L 715 218 L 735 92 L 755 232 L 770 200 L 820 200"
            fill="none"
            stroke="#111827"
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
          {/* Labels */}
          <text x="165" y="160" textAnchor="middle" fill="#1E40AF" fontSize="14" fontWeight="700">P wave</text>
          <text x="270" y="84" textAnchor="middle" fill="#DC2626" fontSize="15" fontWeight="700">QRS (&lt;120ms)</text>
          <text x="405" y="142" textAnchor="middle" fill="#059669" fontSize="14" fontWeight="700">T wave</text>
          <text x="505" y="178" textAnchor="middle" fill="#7C3AED" fontSize="12" fontWeight="700">U (if ↓K⁺)</text>
          {/* Brackets */}
          <line x1="140" y1="252" x2="245" y2="252" stroke="#1E40AF" strokeWidth="2.2" />
          <text x="192" y="272" textAnchor="middle" fill="#1E40AF" fontSize="12" fontWeight="700">PR: 120–200ms (3–5 small boxes)</text>

          <line x1="245" y1="278" x2="450" y2="278" stroke="#059669" strokeWidth="2.2" />
          <text x="348" y="292" textAnchor="middle" fill="#065F46" fontSize="12" fontWeight="700">QTc &lt; 450ms (M) / &lt; 460ms (F)</text>

          {/* Bottom summary strip */}
          <rect x="35" y="308" width="810" height="92" rx="8" fill="#FFFDF6" stroke="#9E7316" strokeWidth="1.5" />
          <text x="440" y="334" textAnchor="middle" fill="#7D5A0E" fontSize="14" fontWeight="700">
            1 Small Box = 1mm = 0.04s (40ms)  |  1 Large Box = 5mm = 0.20s (200ms)  |  Paper Speed = 25 mm/s
          </text>
          <text x="440" y="360" textAnchor="middle" fill="#241C0B" fontSize="13">
            Regular Rate = 300 ÷ Large Boxes (or 1500 ÷ Small Boxes)  |  Irregular Rate = Beats in 30 Large Boxes (6s) × 10
          </text>
          <text x="440" y="384" textAnchor="middle" fill="#065F46" fontSize="12.5" fontWeight="700">
            8-Step Check: ID/Cal → Rate → Rhythm → Axis → P wave → PR → QRS → ST/T/QT
          </text>
        </DiagramFrame>
      );

    case 'ecg_axis_quadrants':
      return (
        <DiagramFrame title="Cardiac Axis Quadrants (Lead I & Lead aVF Two-Thumb Method)">
          {/* Axis cross */}
          <circle cx="245" cy="235" r="135" fill="#FFFFFF" stroke="#9E7316" strokeWidth="2" />
          <line x1="85" y1="235" x2="405" y2="235" stroke="#241C0B" strokeWidth="2.5" markerEnd="url(#arrowGold)" />
          <line x1="245" y1="80" x2="245" y2="395" stroke="#241C0B" strokeWidth="2.5" markerEnd="url(#arrowGold)" />
          <line x1="245" y1="235" x2="365" y2="305" stroke="#059669" strokeWidth="2" strokeDasharray="5 3" />

          {/* Quadrant Shading */}
          <path d="M 245 235 L 380 235 A 135 135 0 0 1 245 370 Z" fill="#DCFCE7" opacity="0.55" />
          <path d="M 245 235 L 380 235 A 135 135 0 0 0 245 100 Z" fill="#FEF3C7" opacity="0.55" />
          <path d="M 245 235 L 245 370 A 135 135 0 0 1 110 235 Z" fill="#EFF6FF" opacity="0.55" />
          <path d="M 245 235 L 110 235 A 135 135 0 0 1 245 100 Z" fill="#FEE2E2" opacity="0.55" />

          <text x="415" y="240" fill="#1E40AF" fontSize="13" fontWeight="700">Lead I (0°)</text>
          <text x="245" y="410" textAnchor="middle" fill="#1E40AF" fontSize="13" fontWeight="700">Lead aVF (+90°)</text>
          <text x="372" y="320" fill="#065F46" fontSize="12" fontWeight="700">II (+60°)</text>

          <text x="310" y="290" textAnchor="middle" fill="#065F46" fontSize="12" fontWeight="700">Normal (-30° to +90°)</text>
          <text x="315" y="175" textAnchor="middle" fill="#B45309" fontSize="12" fontWeight="700">LAD (&lt; -30°)</text>
          <text x="175" y="295" textAnchor="middle" fill="#1E40AF" fontSize="12" fontWeight="700">RAD (&gt; +90°)</text>
          <text x="175" y="175" textAnchor="middle" fill="#991B1B" fontSize="11.5" fontWeight="700">Extreme Axis</text>

          {/* Summary Table on Right */}
          <rect x="465" y="88" width="380" height="292" rx="10" fill="#FFFFFF" stroke="#D6C690" />
          <text x="655" y="116" textAnchor="middle" fill="#7D5A0E" fontSize="15" fontWeight="700">Quick Interpretation & Causes</text>
          <text x="482" y="148" fill="#065F46" fontSize="13" fontWeight="700">1. Normal: Lead I (+), Lead II (+)</text>
          <text x="482" y="170" fill="#374151" fontSize="12">Physiologic normal (-30° to +90°)</text>
          <text x="482" y="202" fill="#B45309" fontSize="13" fontWeight="700">2. Left Axis Deviation (LAD): I (+), II (-), aVF (-)</text>
          <text x="482" y="224" fill="#374151" fontSize="12">Causes: LBBB, LAFB, Inferior MI, LVH</text>
          <text x="482" y="256" fill="#1E40AF" fontSize="13" fontWeight="700">3. Right Axis Deviation (RAD): I (-), aVF (+)</text>
          <text x="482" y="278" fill="#374151" fontSize="12">Causes: PE, COPD, RVH, LPFB, Lateral MI</text>
          <text x="482" y="310" fill="#991B1B" fontSize="13" fontWeight="700">4. Extreme NW Axis: I (-), aVF (-)</text>
          <text x="482" y="332" fill="#374151" fontSize="12">Think Ventricular Tachycardia or Hyperkalemia!</text>
        </DiagramFrame>
      );

    case 'ecg_arrhythmias_atrial':
      return (
        <DiagramFrame title="Atrial Arrhythmias: AF vs Atrial Flutter vs SVT vs WPW" ecgPaper>
          {/* Strip 1: AF */}
          <rect x="30" y="65" width="820" height="76" rx="6" fill="#FFFFFF" fillOpacity="0.86" stroke="#1E40AF" />
          <text x="45" y="88" fill="#1E40AF" fontSize="13" fontWeight="700">1. Atrial Fibrillation (AF): No P waves + Irregularly Irregular R-R</text>
          <path d="M 45 122 Q 55 117 65 123 Q 75 126 85 120 L 92 78 L 100 128 Q 120 116 140 124 Q 160 118 180 122 L 188 78 L 196 128 Q 215 119 235 123 Q 260 116 290 124 Q 320 118 355 122 L 363 78 L 371 128 Q 395 117 420 122 L 428 78 L 436 128 Q 470 119 520 123 Q 560 117 605 122 L 613 78 L 621 128 Q 660 119 710 122" fill="none" stroke="#111827" strokeWidth="2.5" />

          {/* Strip 2: Atrial Flutter */}
          <rect x="30" y="150" width="820" height="76" rx="6" fill="#FFFFFF" fillOpacity="0.86" stroke="#059669" />
          <text x="45" y="172" fill="#065F46" fontSize="13" fontWeight="700">2. Atrial Flutter (2:1 or 3:1): Sawtooth Baseline (~300/min atrial)</text>
          <path d="M 45 208 L 70 188 L 75 208 L 100 188 L 105 208 L 114 162 L 122 214 L 145 188 L 150 208 L 175 188 L 180 208 L 205 188 L 210 208 L 219 162 L 227 214 L 250 188 L 255 208 L 280 188 L 285 208 L 310 188 L 315 208 L 324 162 L 332 214 L 355 188 L 360 208 L 385 188 L 390 208 L 415 188 L 420 208 L 429 162 L 437 214 L 470 188 L 475 208 L 500 188 L 505 208 L 530 188 L 535 208 L 544 162 L 552 214" fill="none" stroke="#111827" strokeWidth="2.5" />

          {/* Strip 3: SVT */}
          <rect x="30" y="235" width="820" height="76" rx="6" fill="#FFFFFF" fillOpacity="0.86" stroke="#D97706" />
          <text x="45" y="257" fill="#B45309" fontSize="13" fontWeight="700">3. SVT / AVNRT: Rapid Regular Narrow QRS (150–250/min) → Adenosine IV</text>
          <path d="M 45 292 L 75 292 L 82 248 L 90 298 L 115 292 L 122 248 L 130 298 L 155 292 L 162 248 L 170 298 L 195 292 L 202 248 L 210 298 L 235 292 L 242 248 L 250 298 L 275 292 L 282 248 L 290 298 L 315 292 L 322 248 L 330 298 L 355 292 L 362 248 L 370 298 L 395 292 L 402 248 L 410 298 L 435 292 L 442 248 L 450 298" fill="none" stroke="#111827" strokeWidth="2.5" />

          {/* Strip 4: WPW */}
          <rect x="30" y="320" width="820" height="80" rx="6" fill="#FFFFFF" fillOpacity="0.86" stroke="#DC2626" />
          <text x="45" y="342" fill="#991B1B" fontSize="13" fontWeight="700">4. WPW Syndrome: Short PR + Slurred Delta Wave + Wide QRS (No AV blockers in WPW+AF!)</text>
          <path d="M 60 380 L 120 380 Q 135 362 150 380 L 160 380 L 190 335 L 202 388 L 235 380 Q 260 364 285 380 L 345 380 Q 360 362 375 380 L 385 380 L 415 335 L 427 388 L 460 380" fill="none" stroke="#111827" strokeWidth="2.8" />
          <text x="172" y="352" fill="#DC2626" fontSize="12" fontWeight="700">Delta wave ↗</text>
        </DiagramFrame>
      );

    case 'ecg_av_blocks':
      return (
        <DiagramFrame title="AV Conduction Blocks: 1st Degree, Mobitz I, Mobitz II & 3rd Degree" ecgPaper>
          <rect x="30" y="64" width="820" height="76" rx="6" fill="#FFFFFF" fillOpacity="0.86" stroke="#1E40AF" />
          <text x="45" y="85" fill="#1E40AF" fontSize="13" fontWeight="700">1st Degree AV Block: Constant Prolonged PR &gt; 200ms (Every P conducts)</text>
          <path d="M 55 124 Q 70 105 85 124 L 145 124 L 154 78 L 162 130 L 210 124 Q 225 105 240 124 L 300 124 L 309 78 L 317 130 L 365 124" fill="none" stroke="#111827" strokeWidth="2.5" />

          <rect x="30" y="148" width="820" height="78" rx="6" fill="#FFFFFF" fillOpacity="0.86" stroke="#059669" />
          <text x="45" y="169" fill="#065F46" fontSize="13" fontWeight="700">2nd Degree Mobitz I (Wenckebach): PR lengthens progressively → Dropped QRS</text>
          <path d="M 55 210 Q 68 192 80 210 L 105 210 L 113 166 L 121 216 L 165 210 Q 178 192 190 210 L 245 210 L 253 166 L 261 216 L 305 210 Q 318 192 330 210 L 415 210 L 423 166 L 431 216 L 470 210 Q 483 192 495 210 L 570 210" fill="none" stroke="#111827" strokeWidth="2.5" />
          <text x="530" y="198" fill="#DC2626" fontSize="12" fontWeight="700">P dropped!</text>

          <rect x="30" y="234" width="820" height="78" rx="6" fill="#FFFFFF" fillOpacity="0.86" stroke="#D97706" />
          <text x="45" y="255" fill="#B45309" fontSize="13" fontWeight="700">2nd Degree Mobitz II: Constant PR → Sudden Dropped QRS (Needs Pacemaker!)</text>
          <path d="M 55 296 Q 68 278 80 296 L 112 296 L 120 252 L 128 302 L 185 296 Q 198 278 210 296 L 242 296 L 250 252 L 258 302 L 315 296 Q 328 278 340 296 L 445 296 Q 458 278 470 296 L 502 296 L 510 252 L 518 302" fill="none" stroke="#111827" strokeWidth="2.5" />
          <text x="382" y="286" fill="#DC2626" fontSize="12" fontWeight="700">Sudden Drop!</text>

          <rect x="30" y="320" width="820" height="80" rx="6" fill="#FFFFFF" fillOpacity="0.86" stroke="#DC2626" />
          <text x="45" y="341" fill="#991B1B" fontSize="13" fontWeight="700">3rd Degree (Complete Heart Block): Complete AV Dissociation (P march & QRS march independently)</text>
          <path d="M 55 382 Q 67 366 79 382 L 140 382 Q 152 366 164 382 L 182 382 L 194 342 L 208 388 L 225 382 Q 237 366 249 382 L 310 382 Q 322 366 334 382 L 395 382 Q 407 366 419 382 L 435 382 L 447 342 L 461 388 L 480 382" fill="none" stroke="#111827" strokeWidth="2.5" />
        </DiagramFrame>
      );

    case 'ecg_bbb_marrow':
      return (
        <DiagramFrame title="RBBB (MaRRoW) vs LBBB (WiLLiaM) & Sgarbossa Criteria" ecgPaper>
          <rect x="35" y="70" width="390" height="215" rx="8" fill="#FFFFFF" fillOpacity="0.9" stroke="#1E40AF" strokeWidth="2" />
          <text x="230" y="96" textAnchor="middle" fill="#1E40AF" fontSize="15" fontWeight="700">RBBB — MaRRoW (QRS ≥ 120ms)</text>
          {/* V1 M shape */}
          <text x="70" y="135" fill="#241C0B" fontSize="13" fontWeight="700">V1 (M):</text>
          <path d="M 125 180 L 145 140 L 160 192 L 182 120 L 198 180 L 235 180" fill="none" stroke="#1E40AF" strokeWidth="3.2" />
          <text x="175" y="212" textAnchor="middle" fill="#1E40AF" fontSize="12">rSR&apos; (Rabbit Ears)</text>
          {/* V6 W / slurred S */}
          <text x="255" y="135" fill="#241C0B" fontSize="13" fontWeight="700">V6 (W):</text>
          <path d="M 305 180 L 325 130 L 342 205 L 375 205 L 385 180 L 408 180" fill="none" stroke="#1E40AF" strokeWidth="3.2" />
          <text x="350" y="226" textAnchor="middle" fill="#1E40AF" fontSize="12">Deep slurred S wave</text>
          <text x="230" y="265" textAnchor="middle" fill="#374151" fontSize="12">Seen in PE, ASD, IHD, or normal variant</text>

          <rect x="455" y="70" width="390" height="215" rx="8" fill="#FFFFFF" fillOpacity="0.9" stroke="#DC2626" strokeWidth="2" />
          <text x="650" y="96" textAnchor="middle" fill="#991B1B" fontSize="15" fontWeight="700">LBBB — WiLLiaM (Always Pathological!)</text>
          <text x="485" y="135" fill="#241C0B" fontSize="13" fontWeight="700">V1 (W):</text>
          <path d="M 540 160 L 560 225 L 580 205 L 598 225 L 615 160 L 645 160" fill="none" stroke="#DC2626" strokeWidth="3.2" />
          <text x="580" y="245" textAnchor="middle" fill="#991B1B" fontSize="12">Deep broad QS / W</text>
          <text x="670" y="135" fill="#241C0B" fontSize="13" fontWeight="700">V6 (M):</text>
          <path d="M 725 185 L 745 125 L 762 142 L 780 125 L 798 185 L 822 185" fill="none" stroke="#DC2626" strokeWidth="3.2" />
          <text x="772" y="212" textAnchor="middle" fill="#991B1B" fontSize="12">Broad notched R</text>
          <text x="650" y="265" textAnchor="middle" fill="#374151" fontSize="12">Check Sgarbossa for Acute MI in LBBB</text>

          <rect x="35" y="300" width="810" height="100" rx="8" fill="#FFFDF6" stroke="#9E7316" strokeWidth="1.5" />
          <text x="440" y="326" textAnchor="middle" fill="#7D5A0E" fontSize="14" fontWeight="700">Modified Sgarbossa Criteria (Diagnosing STEMI inside LBBB):</text>
          <text x="440" y="352" textAnchor="middle" fill="#241C0B" fontSize="12.5">1. Concordant ST elevation ≥ 1mm in any lead with (+) QRS   |   2. Concordant ST depression ≥ 1mm in V1–V3</text>
          <text x="440" y="376" textAnchor="middle" fill="#241C0B" fontSize="12.5">3. Excessively Discordant ST elevation ≥ 25% of preceding S-wave depth (ST / S ≤ -0.25)</text>
        </DiagramFrame>
      );

    case 'ecg_ventricular_vt_vf':
      return (
        <DiagramFrame title="Ventricular Arrhythmias: Monomorphic VT, Torsades & VF" ecgPaper>
          <rect x="30" y="68" width="820" height="96" rx="6" fill="#FFFFFF" fillOpacity="0.88" stroke="#DC2626" />
          <text x="45" y="92" fill="#991B1B" fontSize="13" fontWeight="700">1. Monomorphic VT (Broad Regular QRS ≥ 120ms, AV Dissociation / Fusion beats)</text>
          <path d="M 45 130 C 60 85, 80 85, 95 146 C 110 85, 130 85, 145 146 C 160 85, 180 85, 195 146 C 210 85, 230 85, 245 146 C 260 85, 280 85, 295 146 C 310 85, 330 85, 345 146 C 360 85, 380 85, 395 146 C 410 85, 430 85, 445 146 C 460 85, 480 85, 495 146" fill="none" stroke="#111827" strokeWidth="3" />

          <rect x="30" y="176" width="820" height="100" rx="6" fill="#FFFFFF" fillOpacity="0.88" stroke="#D97706" />
          <text x="45" y="200" fill="#B45309" fontSize="13" fontWeight="700">2. Torsades de Pointes (Polymorphic VT twisting around baseline; Rx: IV Magnesium Sulfate 2g!)</text>
          <path d="M 45 235 Q 60 198 75 262 Q 90 212 105 248 Q 120 225 135 236 Q 150 202 165 266 Q 180 194 195 268 Q 210 202 225 264 Q 240 222 255 244 Q 270 226 285 238 Q 300 195 315 266 Q 330 194 345 268 Q 360 205 375 260" fill="none" stroke="#B45309" strokeWidth="2.8" />

          <rect x="30" y="288" width="820" height="106" rx="6" fill="#FFFFFF" fillOpacity="0.88" stroke="#991B1B" />
          <text x="45" y="312" fill="#991B1B" fontSize="13" fontWeight="700">3. Ventricular Fibrillation (VF): Chaotic No-QRS Cardiac Arrest → CPR + Unsynchronized Defibrillation!</text>
          <path d="M 45 352 Q 58 328 72 372 Q 82 342 98 360 Q 112 318 128 380 Q 144 338 158 355 Q 170 322 185 376 Q 200 344 218 364 Q 232 324 248 372 Q 264 335 280 356 Q 295 322 315 374 Q 332 338 350 362" fill="none" stroke="#991B1B" strokeWidth="2.8" />
        </DiagramFrame>
      );

    case 'ecg_stemi_territories':
      return (
        <DiagramFrame title="STEMI Territories, Coronary Arteries vs Pericarditis" ecgPaper>
          <rect x="35" y="68" width="400" height="205" rx="8" fill="#FFFFFF" fillOpacity="0.92" stroke="#DC2626" strokeWidth="2" />
          <text x="235" y="94" textAnchor="middle" fill="#991B1B" fontSize="14" fontWeight="700">STEMI (Convex / Tombstone + Reciprocal)</text>
          <path d="M 60 195 L 115 195 L 125 125 L 136 142 C 165 110, 210 128, 240 195 L 300 195" fill="none" stroke="#DC2626" strokeWidth="3.5" />
          <text x="195" y="118" fill="#DC2626" fontSize="12" fontWeight="700">Convex ST ↑</text>
          <text x="55" y="226" fill="#241C0B" fontSize="12" fontWeight="700">• Anterior (V1–V4) → LAD</text>
          <text x="55" y="246" fill="#241C0B" fontSize="12" fontWeight="700">• Inferior (II, III, aVF) → RCA (Check V4R!)</text>
          <text x="55" y="264" fill="#241C0B" fontSize="12" fontWeight="700">• Lateral (I, aVL, V5–V6) → LCx</text>

          <rect x="455" y="68" width="390" height="205" rx="8" fill="#FFFFFF" fillOpacity="0.92" stroke="#059669" strokeWidth="2" />
          <text x="650" y="94" textAnchor="middle" fill="#065F46" fontSize="14" fontWeight="700">Acute Pericarditis (Diffuse Concave + PR ↓)</text>
          <path d="M 485 190 Q 500 175 515 190 L 535 198 L 545 126 L 555 202 C 575 182, 600 155, 625 152 Q 645 170 675 190" fill="none" stroke="#059669" strokeWidth="3.5" />
          <text x="530" y="218" fill="#DC2626" fontSize="11.5" fontWeight="700">PR ↓</text>
          <text x="600" y="144" fill="#065F46" fontSize="11.5" fontWeight="700">Concave ST ↑</text>
          <text x="475" y="240" fill="#241C0B" fontSize="12">• Affects almost ALL leads (not 1 artery)</text>
          <text x="475" y="260" fill="#241C0B" fontSize="12">• Rx: High-dose NSAID + Colchicine</text>

          <rect x="35" y="286" width="810" height="114" rx="8" fill="#FFFDF6" stroke="#9E7316" />
          <text x="440" y="314" textAnchor="middle" fill="#7D5A0E" fontSize="14" fontWeight="700">High-Risk STEMI Equivalents & Traps:</text>
          <text x="55" y="340" fill="#241C0B" fontSize="12.5">• Posterior MI: ST depression in V1–V3 + tall R waves (Verify with V7–V9)</text>
          <text x="55" y="362" fill="#241C0B" fontSize="12.5">• Wellens Syndrome (V2–V3 biphasic/deep symmetric T inversion after pain stops) → Critical proximal LAD</text>
          <text x="55" y="384" fill="#991B1B" fontSize="12.5" fontWeight="700">• Right Ventricular MI (III &gt; II + V4R ↑): NO NITRATES! Give IV Fluids.</text>
        </DiagramFrame>
      );

    case 'ecg_electrolytes':
      return (
        <DiagramFrame title="ECG Electrolyte Patterns: K+, Ca2+, Digoxin, Hypothermia & PE" ecgPaper>
          <rect x="30" y="68" width="265" height="150" rx="8" fill="#FFFFFF" fillOpacity="0.92" stroke="#DC2626" />
          <text x="162" y="92" textAnchor="middle" fill="#991B1B" fontSize="13" fontWeight="700">Hyperkalemia Progression</text>
          <path d="M 45 170 L 75 170 L 82 125 L 90 175 L 105 170 L 122 104 L 138 170 L 175 170 Q 195 108 215 170 Q 235 210 255 170" fill="none" stroke="#DC2626" strokeWidth="2.8" />
          <text x="162" y="202" textAnchor="middle" fill="#241C0B" fontSize="11">Peaked T → Flat P → Wide QRS → Sine Wave</text>

          <rect x="308" y="68" width="265" height="150" rx="8" fill="#FFFFFF" fillOpacity="0.92" stroke="#1E40AF" />
          <text x="440" y="92" textAnchor="middle" fill="#1E40AF" fontSize="13" fontWeight="700">Hypokalemia (Flat T + U wave)</text>
          <path d="M 328 165 L 365 165 Q 375 152 385 165 L 402 165 L 410 118 L 418 172 L 455 174 Q 470 166 485 168 Q 505 140 525 165" fill="none" stroke="#1E40AF" strokeWidth="2.8" />
          <text x="505" y="135" textAnchor="middle" fill="#1E40AF" fontSize="12" fontWeight="700">U wave</text>
          <text x="440" y="202" textAnchor="middle" fill="#241C0B" fontSize="11">ST ↓ + Flat T + Prominent U + Long QU</text>

          <rect x="586" y="68" width="265" height="150" rx="8" fill="#FFFFFF" fillOpacity="0.92" stroke="#059669" />
          <text x="718" y="92" textAnchor="middle" fill="#065F46" fontSize="13" fontWeight="700">Digoxin Effect & Hypothermia</text>
          <path d="M 605 162 L 640 162 L 648 116 L 656 172 C 675 186, 700 186, 725 158 L 755 162 L 762 118 L 770 144 L 785 162" fill="none" stroke="#065F46" strokeWidth="2.8" />
          <text x="688" y="198" textAnchor="middle" fill="#065F46" fontSize="11">Scooped ST (Dali) + Osborn J-wave</text>

          <rect x="30" y="232" width="820" height="162" rx="8" fill="#FFFDF6" stroke="#9E7316" />
          <text x="440" y="260" textAnchor="middle" fill="#7D5A0E" fontSize="14" fontWeight="700">Quick Reference: Calcium, Pulmonary Embolism & Chamber Hypertrophy</text>
          <text x="50" y="290" fill="#241C0B" fontSize="12.5">• Hypercalcemia → Short QTc   |   • Hypocalcemia → Prolonged QTc (long ST segment)</text>
          <text x="50" y="316" fill="#241C0B" fontSize="12.5">• Pulmonary Embolism → Most common: Sinus Tachycardia; Classic: S1 Q3 T3 + T-inversion V1–V4</text>
          <text x="50" y="342" fill="#241C0B" fontSize="12.5">• LVH (Sokolow-Lyon): S in V1 + R in V5/V6 ≥ 35mm   |   LAE: Notched P-mitrale   |   RAE: Peaked P-pulmonale</text>
          <text x="50" y="368" fill="#991B1B" fontSize="12.5" fontWeight="700">• Hyperkalemia ECG Emergency: 1st IV Calcium Gluconate 10% (stabilizes heart) → 2nd Insulin + Dextrose</text>
        </DiagramFrame>
      );

    case 'ob_partogram_labor':
      return (
        <DiagramFrame title="WHO Modified Partogram & Fetal Head Station">
          <line x1="80" y1="330" x2="430" y2="330" stroke="#241C0B" strokeWidth="2" />
          <line x1="80" y1="330" x2="80" y2="85" stroke="#241C0B" strokeWidth="2" />
          <text x="255" y="362" textAnchor="middle" fill="#241C0B" fontSize="12" fontWeight="700">Hours in Active Labor (4cm → 10cm, 1 cm/hr)</text>
          {/* Alert & Action lines */}
          <line x1="80" y1="240" x2="290" y2="100" stroke="#D97706" strokeWidth="3.5" />
          <text x="195" y="130" fill="#B45309" fontSize="12" fontWeight="700">Alert Line</text>
          <line x1="200" y1="240" x2="410" y2="100" stroke="#DC2626" strokeWidth="3.5" />
          <text x="355" y="140" fill="#DC2626" fontSize="12" fontWeight="700">Action Line (+4h)</text>
          <path d="M 80 240 L 145 198 L 210 155 L 270 112" fill="none" stroke="#059669" strokeWidth="3.5" />
          <text x="155" y="218" fill="#065F46" fontSize="11.5" fontWeight="700">Normal Progress</text>

          <rect x="465" y="85" width="380" height="295" rx="10" fill="#FFFFFF" stroke="#9E7316" />
          <text x="655" y="114" textAnchor="middle" fill="#7D5A0E" fontSize="15" fontWeight="700">Fetal Station & 3 Stages of Labor</text>
          <line x1="510" y1="205" x2="800" y2="205" stroke="#DC2626" strokeWidth="2" strokeDasharray="5 3" />
          <text x="655" y="198" textAnchor="middle" fill="#DC2626" fontSize="12" fontWeight="700">Ischial Spines = Station 0 (Engaged!)</text>
          <text x="655" y="155" textAnchor="middle" fill="#1E40AF" fontSize="12">-3, -2, -1 (Above Ischial Spines)</text>
          <text x="655" y="232" textAnchor="middle" fill="#065F46" fontSize="12">+1, +2, +3 (Crowning / On Pelvic Floor)</text>
          <line x1="490" y1="255" x2="820" y2="255" stroke="#E5D9AD" />
          <text x="490" y="282" fill="#241C0B" fontSize="12">Stage 1: Latent (&lt;4–6cm) → Active (to 10cm)</text>
          <text x="490" y="306" fill="#241C0B" fontSize="12">Stage 2: 10cm → Delivery of Baby</text>
          <text x="490" y="330" fill="#241C0B" fontSize="12">Stage 3: Placenta (AMTSL: Oxytocin 10 IU IM)</text>
          <text x="490" y="356" fill="#991B1B" fontSize="12" fontWeight="700">Crossing Alert Line → Check 3 Ps (Power, Passenger, Passage)</text>
        </DiagramFrame>
      );

    case 'ob_hemorrhage_placenta':
      return (
        <DiagramFrame title="Antepartum Hemorrhage Types & 4Ts Postpartum Management">
          <rect x="40" y="80" width="250" height="175" rx="10" fill="#FFF1F2" stroke="#DC2626" />
          <text x="165" y="106" textAnchor="middle" fill="#991B1B" fontSize="14" fontWeight="700">Placenta Previa</text>
          <ellipse cx="165" cy="180" rx="58" ry="62" fill="#FFFDF6" stroke="#9E7316" strokeWidth="2.5" />
          <path d="M 122 222 Q 165 245 208 222" fill="#DC2626" opacity="0.7" />
          <text x="165" y="246" textAnchor="middle" fill="#241C0B" fontSize="11.5">Painless Bright Red | NO PV EXAM!</text>

          <rect x="315" y="80" width="250" height="175" rx="10" fill="#FEF3C7" stroke="#D97706" />
          <text x="440" y="106" textAnchor="middle" fill="#92400E" fontSize="14" fontWeight="700">Placental Abruption</text>
          <ellipse cx="440" cy="180" rx="58" ry="62" fill="#FFFDF6" stroke="#9E7316" strokeWidth="2.5" />
          <path d="M 385 155 Q 395 190 408 165" fill="#7F1D1D" />
          <text x="440" y="246" textAnchor="middle" fill="#241C0B" fontSize="11.5">Painful Woody Uterus + Fetal Distress/DIC</text>

          <rect x="590" y="80" width="250" height="175" rx="10" fill="#EFF6FF" stroke="#1E40AF" />
          <text x="715" y="106" textAnchor="middle" fill="#1E40AF" fontSize="14" fontWeight="700">Vasa Previa</text>
          <ellipse cx="715" cy="180" rx="58" ry="62" fill="#FFFDF6" stroke="#9E7316" strokeWidth="2.5" />
          <line x1="680" y1="230" x2="750" y2="230" stroke="#DC2626" strokeWidth="4" />
          <text x="715" y="246" textAnchor="middle" fill="#241C0B" fontSize="11.5">Fetal vessels over os → Crash C-Section!</text>

          <rect x="40" y="272" width="800" height="118" rx="10" fill="#FFFFFF" stroke="#9E7316" />
          <text x="440" y="298" textAnchor="middle" fill="#7D5A0E" fontSize="15" fontWeight="700">Postpartum Hemorrhage (PPH): 4 Ts & Stepwise Control</text>
          <text x="65" y="324" fill="#241C0B" fontSize="12.5">1. Tone (Atony 70%): Massage → Oxytocin → Ergometrine (No HTN) → Carboprost (No Asthma) → TXA 1g IV → Bakri Balloon</text>
          <text x="65" y="348" fill="#241C0B" fontSize="12.5">2. Tissue (Retained placenta)   |   3. Trauma (Tears / Uterine rupture)   |   4. Thrombin (Coagulopathy / DIC)</text>
          <text x="65" y="372" fill="#991B1B" fontSize="12" fontWeight="700">Surgical fallback: B-Lynch brace suture → Artery ligation → Peripartum Hysterectomy</text>
        </DiagramFrame>
      );

    case 'ob_preeclampsia_mgmt':
      return (
        <DiagramFrame title="Severe Preeclampsia, HELLP & MgSO4 Protocol">
          <rect x="40" y="82" width="385" height="295" rx="10" fill="#FFFDF6" stroke="#DC2626" strokeWidth="1.5" />
          <text x="232" y="110" textAnchor="middle" fill="#991B1B" fontSize="15" fontWeight="700">Diagnostic Features (≥20 weeks)</text>
          <text x="58" y="140" fill="#241C0B" fontSize="12.5">• BP ≥ 140/90 (Severe ≥ 160/110) + Proteinuria ≥ 300mg/24h</text>
          <text x="58" y="166" fill="#241C0B" fontSize="12.5">• OR End-Organ Damage:</text>
          <text x="72" y="190" fill="#991B1B" fontSize="12">- Platelets &lt; 100,000   |   - AST/ALT &gt; 2× Upper limit</text>
          <text x="72" y="212" fill="#991B1B" fontSize="12">- Creatinine &gt; 1.1 mg/dL   |   - Pulmonary Edema</text>
          <text x="72" y="234" fill="#991B1B" fontSize="12">- Severe Headache, Visual Scotomata, Epigastric pain</text>
          <rect x="60" y="258" width="345" height="98" rx="8" fill="#FEF3C7" stroke="#D97706" />
          <text x="232" y="284" textAnchor="middle" fill="#92400E" fontSize="13.5" fontWeight="700">HELLP Syndrome = Immediate Stabilization & Delivery</text>
          <text x="232" y="308" textAnchor="middle" fill="#241C0B" fontSize="12">Hemolysis (Schistocytes/↑LDH) + Elevated Liver + Low Platelets</text>
          <text x="232" y="334" textAnchor="middle" fill="#065F46" fontSize="12" fontWeight="700">Prevention in high-risk: Low-dose Aspirin from week 12</text>

          <rect x="450" y="82" width="390" height="295" rx="10" fill="#ECFDF5" stroke="#059669" strokeWidth="1.5" />
          <text x="645" y="110" textAnchor="middle" fill="#065F46" fontSize="15" fontWeight="700">MgSO4 & Antihypertensive Protocol</text>
          <text x="468" y="142" fill="#241C0B" fontSize="12.5" fontWeight="700">1. BP Control: IV Labetalol / Hydralazine / Oral Nifedipine</text>
          <text x="468" y="172" fill="#241C0B" fontSize="12.5" fontWeight="700">2. Seizure Prophylaxis/Rx (MgSO4):</text>
          <text x="480" y="196" fill="#241C0B" fontSize="12">Loading: 4g IV over 15–20 min → Maintenance: 1g/hr IV</text>
          <text x="468" y="228" fill="#065F46" fontSize="12.5" fontWeight="700">3. Mandatory Toxicity Monitoring Every Hour:</text>
          <text x="480" y="252" fill="#241C0B" fontSize="12">• Deep Tendon Reflexes (Patellar reflex present!)</text>
          <text x="480" y="274" fill="#241C0B" fontSize="12">• Respiratory Rate &gt; 12–16/min  |  • Urine Output &gt; 30ml/hr</text>
          <rect x="468" y="294" width="355" height="62" rx="8" fill="#FEE2E2" stroke="#DC2626" />
          <text x="645" y="318" textAnchor="middle" fill="#991B1B" fontSize="13" fontWeight="700">If Toxicity (Absent reflex / ↓RR):</text>
          <text x="645" y="340" textAnchor="middle" fill="#241C0B" fontSize="12">STOP MgSO4 + Give IV Calcium Gluconate 10% (10ml)</text>
        </DiagramFrame>
      );

    case 'ob_ctg_fetal':
      return (
        <DiagramFrame title="CTG Monitoring: Early vs Variable vs Late Decelerations">
          {/* Contractions Bottom & FHR Top */}
          <rect x="45" y="75" width="250" height="295" rx="8" fill="#ECFDF5" stroke="#059669" />
          <text x="170" y="102" textAnchor="middle" fill="#065F46" fontSize="14" fontWeight="700">1. Early Deceleration</text>
          <text x="170" y="124" textAnchor="middle" fill="#241C0B" fontSize="11.5">Head Compression (Benign)</text>
          <path d="M 65 165 L 115 165 Q 170 218 225 165 L 275 165" fill="none" stroke="#1E40AF" strokeWidth="3" />
          <path d="M 65 305 L 115 305 Q 170 250 225 305 L 275 305" fill="none" stroke="#059669" strokeWidth="3" />
          <text x="170" y="340" textAnchor="middle" fill="#065F46" fontSize="12" fontWeight="700">Mirror image of contraction</text>

          <rect x="315" y="75" width="250" height="295" rx="8" fill="#FEF3C7" stroke="#D97706" />
          <text x="440" y="102" textAnchor="middle" fill="#92400E" fontSize="14" fontWeight="700">2. Variable Deceleration</text>
          <text x="440" y="124" textAnchor="middle" fill="#241C0B" fontSize="11.5">Cord Compression (Sharp V/W)</text>
          <path d="M 335 165 L 380 165 L 405 228 L 430 165 L 545 165" fill="none" stroke="#B45309" strokeWidth="3" />
          <path d="M 335 305 L 395 305 Q 445 250 495 305 L 545 305" fill="none" stroke="#059669" strokeWidth="3" />
          <text x="440" y="340" textAnchor="middle" fill="#92400E" fontSize="12" fontWeight="700">Check for cord prolapse / Reposition</text>

          <rect x="585" y="75" width="250" height="295" rx="8" fill="#FEE2E2" stroke="#DC2626" />
          <text x="710" y="102" textAnchor="middle" fill="#991B1B" fontSize="14" fontWeight="700">3. Late Deceleration</text>
          <text x="710" y="124" textAnchor="middle" fill="#241C0B" fontSize="11.5">Uteroplacental Insufficiency!</text>
          <path d="M 605 165 L 680 165 Q 740 222 800 165 L 820 165" fill="none" stroke="#DC2626" strokeWidth="3" />
          <path d="M 605 305 L 635 305 Q 690 250 745 305 L 820 305" fill="none" stroke="#059669" strokeWidth="3" />
          <text x="710" y="340" textAnchor="middle" fill="#991B1B" fontSize="12" fontWeight="700">Starts AFTER peak → Fetal Hypoxia!</text>
        </DiagramFrame>
      );

    case 'gyn_palm_coein':
      return (
        <DiagramFrame title="PALM-COEIN Classification of AUB & Gynecological Workup">
          <rect x="40" y="82" width="385" height="295" rx="10" fill="#EFF6FF" stroke="#1E40AF" />
          <text x="232" y="112" textAnchor="middle" fill="#1E40AF" fontSize="16" fontWeight="700">PALM — Structural (Seen on Ultrasound)</text>
          <text x="62" y="148" fill="#241C0B" fontSize="13.5" fontWeight="700">P — Polyp (Endometrial / Cervical)</text>
          <text x="62" y="182" fill="#241C0B" fontSize="13.5" fontWeight="700">A — Adenomyosis (Boggy, tender uterus)</text>
          <text x="62" y="216" fill="#241C0B" fontSize="13.5" fontWeight="700">L — Leiomyoma / Fibroid (Submucosal bleeds)</text>
          <text x="62" y="250" fill="#991B1B" fontSize="13.5" fontWeight="700">M — Malignancy & Hyperplasia (PMB!)</text>
          <rect x="60" y="278" width="345" height="78" rx="8" fill="#FFFFFF" stroke="#93C5FD" />
          <text x="232" y="305" textAnchor="middle" fill="#991B1B" fontSize="12.5" fontWeight="700">Postmenopausal Bleeding Rule:</text>
          <text x="232" y="330" textAnchor="middle" fill="#241C0B" fontSize="12">TVUS (ET ≥ 4mm) → Endometrial Biopsy (Pipelle/Hysteroscopy)</text>

          <rect x="455" y="82" width="385" height="295" rx="10" fill="#ECFDF5" stroke="#059669" />
          <text x="647" y="112" textAnchor="middle" fill="#065F46" fontSize="16" fontWeight="700">COEIN — Non-Structural Causes</text>
          <text x="477" y="148" fill="#241C0B" fontSize="13.5" fontWeight="700">C — Coagulopathy (vWD, Thrombocytopenia)</text>
          <text x="477" y="182" fill="#241C0B" fontSize="13.5" fontWeight="700">O — Ovulatory Dysfunction (PCOS, Thyroid)</text>
          <text x="477" y="216" fill="#241C0B" fontSize="13.5" fontWeight="700">E — Endometrial (Local hemostasis defect)</text>
          <text x="477" y="250" fill="#241C0B" fontSize="13.5" fontWeight="700">I — Iatrogenic (IUCD, Anticoagulants)</text>
          <text x="477" y="284" fill="#241C0B" fontSize="13.5" fontWeight="700">N — Not yet classified</text>
          <text x="647" y="336" textAnchor="middle" fill="#065F46" fontSize="12" fontWeight="700">PCOS Rotterdam (2/3): Oligo-ovulation + Hyperandrogenism + PCO</text>
        </DiagramFrame>
      );

    case 'med_acs_pathway':
      return (
        <DiagramFrame title="Acute Chest Pain Decision Pathway (First 10 Minutes)">
          <rect x="290" y="75" width="300" height="52" rx="8" fill="#241C0B" />
          <text x="440" y="106" textAnchor="middle" fill="#FDE68A" fontSize="14" fontWeight="700">Acute Chest Pain → Immediate 12-Lead ECG</text>
          <line x1="340" y1="127" x2="185" y2="170" stroke="#DC2626" strokeWidth="2.5" markerEnd="url(#arrowGold)" />
          <line x1="440" y1="127" x2="440" y2="170" stroke="#1E40AF" strokeWidth="2.5" markerEnd="url(#arrowBlue)" />
          <line x1="540" y1="127" x2="695" y2="170" stroke="#059669" strokeWidth="2.5" markerEnd="url(#arrowGold)" />

          <rect x="45" y="175" width="260" height="198" rx="10" fill="#FEE2E2" stroke="#DC2626" />
          <text x="175" y="202" textAnchor="middle" fill="#991B1B" fontSize="14" fontWeight="700">ST Elevation / New LBBB</text>
          <text x="60" y="230" fill="#241C0B" fontSize="12">• Aspirin 300mg + P2Y12 (Ticagrelor)</text>
          <text x="60" y="254" fill="#991B1B" fontSize="12" fontWeight="700">• Primary PCI (&lt; 90–120 min)</text>
          <text x="60" y="278" fill="#241C0B" fontSize="12">• Or Fibrinolysis if PCI unavailable</text>
          <text x="60" y="302" fill="#241C0B" fontSize="12">• Long-term: Dual antiplatelet, Statin,</text>
          <text x="68" y="320" fill="#241C0B" fontSize="12">ACEi, Beta-blocker</text>

          <rect x="320" y="175" width="240" height="198" rx="10" fill="#EFF6FF" stroke="#1E40AF" />
          <text x="440" y="202" textAnchor="middle" fill="#1E40AF" fontSize="14" fontWeight="700">ST ↓ / T Inversion → Troponin</text>
          <text x="335" y="232" fill="#241C0B" fontSize="12">• (+) Troponin = NSTEMI</text>
          <text x="335" y="256" fill="#241C0B" fontSize="12">• (-) Troponin = Unstable Angina</text>
          <text x="335" y="280" fill="#241C0B" fontSize="12">• DAPT + Fondaparinux / LMWH</text>
          <text x="335" y="304" fill="#1E40AF" fontSize="12" fontWeight="700">• GRACE Score → Early Angiogram</text>

          <rect x="575" y="175" width="265" height="198" rx="10" fill="#ECFDF5" stroke="#059669" />
          <text x="707" y="202" textAnchor="middle" fill="#065F46" fontSize="14" fontWeight="700">Critical Non-ACS Causes</text>
          <text x="590" y="232" fill="#991B1B" fontSize="12" fontWeight="700">• Aortic Dissection: Tearing back pain,</text>
          <text x="598" y="250" fill="#241C0B" fontSize="11.5">BP gap &gt;20mmHg, wide mediastinum</text>
          <text x="590" y="276" fill="#241C0B" fontSize="12">• PE: Hypoxia, Wells, D-dimer / CTPA</text>
          <text x="590" y="300" fill="#241C0B" fontSize="12">• Tension Pneumothorax: Needle/Drain</text>
          <text x="590" y="324" fill="#241C0B" fontSize="12">• Pericarditis: Worse lying flat</text>
        </DiagramFrame>
      );

    case 'med_lights_effusion':
      return (
        <DiagramFrame title="Pleural Effusion (Light's Criteria) & Obstructive Spirometry">
          <rect x="40" y="78" width="405" height="298" rx="10" fill="#EFF6FF" stroke="#1E40AF" />
          <text x="242" y="106" textAnchor="middle" fill="#1E40AF" fontSize="15" fontWeight="700">Light&apos;s Criteria (Exudate if ANY 1 met)</text>
          <text x="60" y="136" fill="#241C0B" fontSize="12.5" fontWeight="700">1. Pleural Protein / Serum Protein &gt; 0.5</text>
          <text x="60" y="160" fill="#241C0B" fontSize="12.5" fontWeight="700">2. Pleural LDH / Serum LDH &gt; 0.6</text>
          <text x="60" y="184" fill="#241C0B" fontSize="12.5" fontWeight="700">3. Pleural LDH &gt; 2/3 Upper Normal Serum LDH</text>
          <rect x="58" y="206" width="370" height="72" rx="8" fill="#FFFFFF" stroke="#93C5FD" />
          <text x="243" y="230" textAnchor="middle" fill="#065F46" fontSize="12.5" fontWeight="700">Transudate (Hydrostatic/Oncotic):</text>
          <text x="243" y="254" textAnchor="middle" fill="#241C0B" fontSize="12">Heart Failure, Cirrhosis, Nephrotic Syndrome</text>
          <rect x="58" y="288" width="370" height="72" rx="8" fill="#FFF1F2" stroke="#FCA5A5" />
          <text x="243" y="312" textAnchor="middle" fill="#991B1B" fontSize="12.5" fontWeight="700">Exudate (Inflammation / Permeability):</text>
          <text x="243" y="336" textAnchor="middle" fill="#241C0B" fontSize="12">Pneumonia/Empyema, TB (↑ADA), Malignancy, PE</text>

          <rect x="465" y="78" width="375" height="298" rx="10" fill="#FFFFFF" stroke="#9E7316" />
          <text x="652" y="106" textAnchor="middle" fill="#7D5A0E" fontSize="15" fontWeight="700">Spirometry: Obstructive vs Restrictive</text>
          <text x="485" y="142" fill="#1E40AF" fontSize="13" fontWeight="700">Obstructive (Asthma, COPD, Bronchiectasis):</text>
          <text x="495" y="165" fill="#241C0B" fontSize="12">• FEV1/FVC &lt; 0.70  |  TLC ↑ (Air trapping)</text>
          <text x="495" y="185" fill="#065F46" fontSize="12">• Asthma: ≥ 12% &amp; 200ml bronchodilator reversibility</text>
          <text x="495" y="205" fill="#991B1B" fontSize="12">• COPD: Target SpO2 88–92% (Prevent CO2 narcosis!)</text>
          <line x1="485" y1="226" x2="820" y2="226" stroke="#E5D9AD" />
          <text x="485" y="254" fill="#B45309" fontSize="13" fontWeight="700">Restrictive (Pulmonary Fibrosis, Obesity):</text>
          <text x="495" y="276" fill="#241C0B" fontSize="12">• FEV1 ↓ and FVC ↓ proportionally → Ratio ≥ 0.70–0.80</text>
          <text x="495" y="298" fill="#241C0B" fontSize="12">• TLC ↓ &amp; DLCO ↓ (parenchymal) or Normal DLCO (chest wall)</text>
          <text x="652" y="346" textAnchor="middle" fill="#991B1B" fontSize="12" fontWeight="700">CURB-65 ≥ 2–3: Hospital / ICU + IV Antibiotics</text>
        </DiagramFrame>
      );

    case 'med_abg_acidbase':
      return (
        <DiagramFrame title="4-Step ABG Analysis & High Anion Gap (MUDPILES)">
          <rect x="40" y="80" width="380" height="295" rx="10" fill="#FFFFFF" stroke="#1E40AF" />
          <text x="230" y="108" textAnchor="middle" fill="#1E40AF" fontSize="15" fontWeight="700">4 Systematic ABG Steps</text>
          <text x="58" y="138" fill="#241C0B" fontSize="12.5" fontWeight="700">Step 1: Look at pH (Normal 7.35–7.45)</text>
          <text x="70" y="158" fill="#374151" fontSize="12">&lt; 7.35 Acidemia  |  &gt; 7.45 Alkalemia</text>
          <text x="58" y="188" fill="#241C0B" fontSize="12.5" fontWeight="700">Step 2: PaCO2 (35–45) vs HCO3⁻ (22–26)</text>
          <text x="70" y="208" fill="#374151" fontSize="12">ROME: Respiratory Opposite, Metabolic Equal</text>
          <text x="58" y="238" fill="#241C0B" fontSize="12.5" fontWeight="700">Step 3: Winter&apos;s Formula (Metabolic Acidosis)</text>
          <text x="70" y="258" fill="#065F46" fontSize="12" fontWeight="700">Expected PaCO2 = (1.5 × HCO3) + 8 ± 2</text>
          <text x="58" y="288" fill="#241C0B" fontSize="12.5" fontWeight="700">Step 4: Anion Gap = Na⁺ − (Cl⁻ + HCO3⁻)</text>
          <text x="70" y="308" fill="#991B1B" fontSize="12" fontWeight="700">Normal AG = 8–12 mEq/L (&gt;12 = HAGMA)</text>
          <text x="70" y="340" fill="#1E40AF" fontSize="12">SAAG ≥ 1.1 g/dL = Portal Hypertension; Ascites PMN ≥ 250 = SBP</text>

          <rect x="445" y="80" width="395" height="295" rx="10" fill="#FEF3C7" stroke="#D97706" />
          <text x="642" y="108" textAnchor="middle" fill="#92400E" fontSize="15" fontWeight="700">High Anion Gap Causes (MUDPILES / GOLDMARK)</text>
          <text x="465" y="140" fill="#241C0B" fontSize="12.5">• M — Methanol (visual loss)   |   • U — Uremia (CKD/AKI)</text>
          <text x="465" y="168" fill="#241C0B" fontSize="12.5">• D — DKA / Starvation / Alcoholic Ketoacidosis</text>
          <text x="465" y="196" fill="#241C0B" fontSize="12.5">• P — Paraldehyde / Propylene glycol</text>
          <text x="465" y="224" fill="#241C0B" fontSize="12.5">• I — Iron / Isoniazid toxicity</text>
          <text x="465" y="252" fill="#241C0B" fontSize="12.5">• L — Lactic Acidosis (Sepsis, Shock, Metformin)</text>
          <text x="465" y="280" fill="#241C0B" fontSize="12.5">• E — Ethylene glycol (Calcium oxalate crystals)</text>
          <text x="465" y="308" fill="#241C0B" fontSize="12.5">• S — Salicylates (Mixed Resp Alkalosis + HAGMA)</text>
          <text x="642" y="348" textAnchor="middle" fill="#065F46" fontSize="12" fontWeight="700">Normal AG Acidosis (HARDASS): Diarrhea, RTA, Addisons</text>
        </DiagramFrame>
      );

    case 'med_dka_hhs':
      return (
        <DiagramFrame title="DKA Emergency Protocol & Glomerular Syndromes Comparison">
          <rect x="40" y="78" width="420" height="298" rx="10" fill="#FFFDF6" stroke="#DC2626" />
          <text x="250" y="106" textAnchor="middle" fill="#991B1B" fontSize="15" fontWeight="700">DKA Golden Steps (Order Matters!)</text>
          <text x="58" y="138" fill="#1E40AF" fontSize="13" fontWeight="700">1. IV Fluids FIRST: 0.9% Normal Saline 1L/hr</text>
          <text x="58" y="166" fill="#991B1B" fontSize="13" fontWeight="700">2. Check Serum K⁺ BEFORE Insulin:</text>
          <text x="72" y="188" fill="#241C0B" fontSize="12">• K⁺ &lt; 3.3 → HOLD Insulin! Give KCl first!</text>
          <text x="72" y="208" fill="#241C0B" fontSize="12">• K⁺ 3.3–5.3 → Give Insulin + 20–30 mEq KCl/L</text>
          <text x="72" y="228" fill="#241C0B" fontSize="12">• K⁺ &gt; 5.3 → Start Insulin, recheck K⁺ q2h</text>
          <text x="58" y="258" fill="#065F46" fontSize="13" fontWeight="700">3. Regular Insulin IV 0.1 U/kg/hr</text>
          <text x="58" y="284" fill="#241C0B" fontSize="12">4. Add Dextrose 5% when Glucose &lt; 200–250</text>
          <text x="58" y="310" fill="#241C0B" fontSize="12">5. Stop IV insulin ONLY when AG closes &amp; pH &gt; 7.3</text>
          <text x="58" y="334" fill="#7D5A0E" fontSize="11.5">(Overlap SC insulin 1–2 hrs before stopping IV)</text>

          <rect x="480" y="78" width="360" height="298" rx="10" fill="#ECFDF5" stroke="#059669" />
          <text x="660" y="106" textAnchor="middle" fill="#065F46" fontSize="15" fontWeight="700">Nephrotic vs Nephritic + AEIOU</text>
          <text x="498" y="138" fill="#1E40AF" fontSize="13" fontWeight="700">Nephrotic (Podocyte loss):</text>
          <text x="508" y="160" fill="#241C0B" fontSize="12">Protein &gt; 3.5g/d, Albumin &lt; 3, Edema, ↑Lipids</text>
          <text x="498" y="192" fill="#991B1B" fontSize="13" fontWeight="700">Nephritic (Inflammation):</text>
          <text x="508" y="214" fill="#241C0B" fontSize="12">Hematuria (RBC casts), HTN, Oliguria, Azotemia</text>
          <line x1="498" y1="234" x2="820" y2="234" stroke="#A7F3D0" />
          <text x="660" y="260" textAnchor="middle" fill="#991B1B" fontSize="13.5" fontWeight="700">Urgent Dialysis (AEIOU):</text>
          <text x="508" y="286" fill="#241C0B" fontSize="12">A: Acidosis (pH &lt; 7.1 refractory)</text>
          <text x="508" y="306" fill="#241C0B" fontSize="12">E: Electrolytes (Refractory Hyperkalemia)</text>
          <text x="508" y="326" fill="#241C0B" fontSize="12">I: Intoxications  |  O: Overload (Pulm edema)</text>
          <text x="508" y="346" fill="#241C0B" fontSize="12">U: Uremia (Pericarditis / Encephalopathy)</text>
        </DiagramFrame>
      );

    case 'med_stroke_ct':
      return (
        <DiagramFrame title="Acute Stroke Pathway, Meningitis CSF & MCV Anemia Classification">
          <rect x="40" y="78" width="400" height="145" rx="10" fill="#EFF6FF" stroke="#1E40AF" />
          <text x="240" y="104" textAnchor="middle" fill="#1E40AF" fontSize="14" fontWeight="700">Acute Stroke → Non-Contrast Brain CT FIRST!</text>
          <text x="58" y="132" fill="#065F46" fontSize="12.5" fontWeight="700">No Hemorrhage (&lt; 4.5h, BP &lt; 185/110): IV Alteplase (tPA)</text>
          <text x="58" y="156" fill="#241C0B" fontSize="12">Large Vessel Occlusion (&lt; 24h): Mechanical Thrombectomy</text>
          <text x="58" y="180" fill="#991B1B" fontSize="12" fontWeight="700">Hemorrhagic Stroke: NO tPA! Lower BP + Reverse anticoag.</text>
          <text x="58" y="204" fill="#5C4B24" fontSize="11.5">Permissive HTN in Ischemic (no tPA): Do not drop BP unless &gt;220/120</text>

          <rect x="458" y="78" width="382" height="145" rx="10" fill="#FFF1F2" stroke="#DC2626" />
          <text x="649" y="104" textAnchor="middle" fill="#991B1B" fontSize="14" fontWeight="700">CSF Profiles in Meningitis</text>
          <text x="475" y="132" fill="#991B1B" fontSize="12" fontWeight="700">Bacterial: ↑↑PMN, ↑↑Protein, ↓↓Glucose</text>
          <text x="475" y="156" fill="#065F46" fontSize="12" fontWeight="700">Viral: ↑Lymphocytes, Normal Glucose</text>
          <text x="475" y="180" fill="#B45309" fontSize="12" fontWeight="700">TB: ↑Lymphocytes, ↑↑↑Protein (Cobweb), ↓Glucose</text>
          <text x="475" y="204" fill="#241C0B" fontSize="11.5">Rx Adult Bacterial: Ceftriaxone + Vancomycin + Dexamethasone</text>

          <rect x="40" y="240" width="800" height="145" rx="10" fill="#FFFFFF" stroke="#9E7316" />
          <text x="440" y="268" textAnchor="middle" fill="#7D5A0E" fontSize="14.5" fontWeight="700">Anemia Approach by MCV (Microcytic / Normocytic / Macrocytic)</text>
          <text x="58" y="298" fill="#1E40AF" fontSize="12.5" fontWeight="700">MCV &lt; 80 (TAILS): Thalassemia (Normal Mentzer &lt;13), Anemia of Chronic Disease, Iron Def (↓Ferritin), Lead, Sideroblastic</text>
          <text x="58" y="326" fill="#065F46" fontSize="12.5" fontWeight="700">MCV 80–100: Acute Blood Loss, Hemolysis (↑LDH, ↑Retic, ↓Haptoglobin), CKD, Bone Marrow Failure</text>
          <text x="58" y="354" fill="#991B1B" fontSize="12.5" fontWeight="700">MCV &gt; 100: Vitamin B12 Def (Neuropathy + ↑MMA!) vs Folate Def (Normal MMA), Alcohol, Hypothyroidism</text>
        </DiagramFrame>
      );

    case 'surg_hernia_canal':
      return (
        <DiagramFrame title="Inguinal Canal, Hesselbach's Triangle & Femoral Hernia Landmarks">
          {/* Ligament & Triangle */}
          <line x1="90" y1="295" x2="395" y2="115" stroke="#241C0B" strokeWidth="5" />
          <text x="200" y="255" fill="#241C0B" fontSize="13" fontWeight="700" transform="rotate(-31 200 255)">Inguinal Ligament (ASIS → Pubic Tubercle)</text>
          <circle cx="90" cy="295" r="8" fill="#9E7316" />
          <text x="90" y="324" textAnchor="middle" fill="#7D5A0E" fontSize="12" fontWeight="700">Pubic Tubercle</text>
          <circle cx="395" cy="115" r="7" fill="#9E7316" />
          <text x="395" y="102" textAnchor="middle" fill="#7D5A0E" fontSize="12" fontWeight="700">ASIS</text>

          {/* Inferior Epigastric Vessels */}
          <line x1="205" y1="228" x2="180" y2="90" stroke="#DC2626" strokeWidth="4" />
          <text x="215" y="108" fill="#DC2626" fontSize="12" fontWeight="700">Inferior Epigastric Vessels</text>

          {/* Direct vs Indirect */}
          <polygon points="105,275 202,225 182,115 105,115" fill="#EFF6FF" opacity="0.7" stroke="#1E40AF" strokeDasharray="4 3" />
          <circle cx="145" cy="190" r="18" fill="#1E40AF" opacity="0.22" stroke="#1E40AF" strokeWidth="2" />
          <text x="145" y="195" textAnchor="middle" fill="#1E40AF" fontSize="12" fontWeight="700">Direct</text>

          <circle cx="265" cy="175" r="20" fill="#059669" opacity="0.22" stroke="#059669" strokeWidth="2" />
          <text x="265" y="180" textAnchor="middle" fill="#065F46" fontSize="12" fontWeight="700">Indirect</text>

          <circle cx="150" cy="318" r="18" fill="#FEE2E2" stroke="#DC2626" strokeWidth="2" />
          <text x="225" y="324" fill="#991B1B" fontSize="12.5" fontWeight="700">Femoral Hernia (Below &amp; Lateral!)</text>

          <rect x="445" y="80" width="395" height="295" rx="10" fill="#FFFFFF" stroke="#D6C690" />
          <text x="642" y="110" textAnchor="middle" fill="#7D5A0E" fontSize="15" fontWeight="700">OSCE Clinical Differentiation</text>
          <text x="462" y="142" fill="#065F46" fontSize="13" fontWeight="700">Indirect Inguinal (Most Common Overall):</text>
          <text x="472" y="164" fill="#241C0B" fontSize="12">LATERAL to Inf Epigastric; Deep ring occlusion controls it!</text>
          <text x="462" y="196" fill="#1E40AF" fontSize="13" fontWeight="700">Direct Inguinal (Hesselbach&apos;s Triangle):</text>
          <text x="472" y="218" fill="#241C0B" fontSize="12">MEDIAL to Inf Epigastric; pops out despite deep ring pressure</text>
          <text x="462" y="250" fill="#991B1B" fontSize="13" fontWeight="700">Femoral Hernia (High Strangulation Risk!):</text>
          <text x="472" y="272" fill="#241C0B" fontSize="12">Emerges BELOW &amp; LATERAL to Pubic Tubercle (Females &gt; Males)</text>
          <text x="462" y="308" fill="#7D5A0E" fontSize="12.5" fontWeight="700">Inguinal Hernia = Above &amp; Medial to Pubic Tubercle</text>
          <text x="462" y="338" fill="#991B1B" fontSize="12">Strangulated: Painful, tense, irreducible, no cough impulse → OR!</text>
        </DiagramFrame>
      );

    case 'surg_burns_rule9':
      return (
        <DiagramFrame title="Wallace Rule of 9s (Adults) & Parkland Resuscitation Formula">
          {/* Stylised Human Silhouette Front */}
          <circle cx="170" cy="115" r="24" fill="#FEF3C7" stroke="#9E7316" strokeWidth="2" />
          <text x="170" y="120" textAnchor="middle" fill="#241C0B" fontSize="12" fontWeight="700">9%</text>
          {/* Torso */}
          <rect x="128" y="144" width="84" height="105" rx="8" fill="#FEE2E2" stroke="#DC2626" strokeWidth="2" />
          <text x="170" y="192" textAnchor="middle" fill="#991B1B" fontSize="13" fontWeight="700">18% Front</text>
          <text x="170" y="212" textAnchor="middle" fill="#991B1B" fontSize="11.5">(+18% Back)</text>
          {/* Arms */}
          <rect x="85" y="148" width="34" height="90" rx="8" fill="#EFF6FF" stroke="#1E40AF" strokeWidth="2" />
          <text x="102" y="195" textAnchor="middle" fill="#1E40AF" fontSize="11.5" fontWeight="700">9%</text>
          <rect x="221" y="148" width="34" height="90" rx="8" fill="#EFF6FF" stroke="#1E40AF" strokeWidth="2" />
          <text x="238" y="195" textAnchor="middle" fill="#1E40AF" fontSize="11.5" fontWeight="700">9%</text>
          {/* Legs */}
          <rect x="130" y="255" width="36" height="110" rx="8" fill="#ECFDF5" stroke="#059669" strokeWidth="2" />
          <text x="148" y="312" textAnchor="middle" fill="#065F46" fontSize="12" fontWeight="700">18%</text>
          <rect x="174" y="255" width="36" height="110" rx="8" fill="#ECFDF5" stroke="#059669" strokeWidth="2" />
          <text x="192" y="312" textAnchor="middle" fill="#065F46" fontSize="12" fontWeight="700">18%</text>
          <text x="170" y="388" textAnchor="middle" fill="#991B1B" fontSize="11.5" fontWeight="700">Perineum = 1% | Infant Head = 18%, each Leg = 14%</text>

          <rect x="315" y="82" width="525" height="298" rx="10" fill="#FFFFFF" stroke="#9E7316" />
          <text x="577" y="112" textAnchor="middle" fill="#7D5A0E" fontSize="15" fontWeight="700">Parkland Formula & Emergency Burn Priorities</text>
          <rect x="340" y="132" width="475" height="62" rx="8" fill="#EFF6FF" stroke="#1E40AF" />
          <text x="577" y="158" textAnchor="middle" fill="#1E40AF" fontSize="14.5" fontWeight="700">
            24h Ringer&apos;s Lactate = 4 ml × Weight (kg) × %TBSA Burn
          </text>
          <text x="577" y="180" textAnchor="middle" fill="#241C0B" fontSize="12">
            50% in First 8 Hours (counted from TIME OF BURN!) + 50% in Next 16 Hours
          </text>
          <text x="345" y="226" fill="#991B1B" fontSize="13" fontWeight="700">1. Inhalational Injury Signs → INTUBATE EARLY!</text>
          <text x="355" y="248" fill="#241C0B" fontSize="12">Singed nasal hairs, soot in sputum, hoarseness, stridor, enclosed fire</text>
          <text x="345" y="278" fill="#065F46" fontSize="13" fontWeight="700">2. Target Urine Output (Best resuscitation guide):</text>
          <text x="355" y="300" fill="#241C0B" fontSize="12">Adults: 0.5 ml/kg/hr  |  Children: 1 ml/kg/hr  |  Electrical: 1.5–2 ml/kg/hr</text>
          <text x="345" y="330" fill="#B45309" fontSize="13" fontWeight="700">3. Circumferential Full-Thickness Burn → Escharotomy</text>
          <text x="355" y="352" fill="#241C0B" fontSize="12">Prevents compartment syndrome in limbs &amp; chest restriction</text>
        </DiagramFrame>
      );

    case 'surg_obstruction_radiology':
      return (
        <DiagramFrame title="Radiological Signs: SBO vs LBO vs Sigmoid Volvulus vs Perforation">
          <rect x="40" y="80" width="188" height="285" rx="8" fill="#111827" stroke="#9E7316" strokeWidth="2" />
          <text x="134" y="106" textAnchor="middle" fill="#FDE68A" fontSize="13" fontWeight="700">Small Bowel (SBO)</text>
          {/* Central stepladder lines */}
          <line x1="72" y1="155" x2="195" y2="155" stroke="#E5E7EB" strokeWidth="3" />
          <line x1="72" y1="190" x2="195" y2="190" stroke="#E5E7EB" strokeWidth="3" />
          <line x1="72" y1="225" x2="195" y2="225" stroke="#E5E7EB" strokeWidth="3" />
          <text x="134" y="268" textAnchor="middle" fill="#93C5FD" fontSize="11.5" fontWeight="700">• Central position</text>
          <text x="134" y="290" textAnchor="middle" fill="#93C5FD" fontSize="11.5">• Valvulae conniventes</text>
          <text x="134" y="310" textAnchor="middle" fill="#D1D5DB" fontSize="11">(Go ALL the way across)</text>
          <text x="134" y="340" textAnchor="middle" fill="#6EE7B7" fontSize="11">Adhesions #1, Hernia #2</text>

          <rect x="244" y="80" width="188" height="285" rx="8" fill="#111827" stroke="#9E7316" strokeWidth="2" />
          <text x="338" y="106" textAnchor="middle" fill="#FDE68A" fontSize="13" fontWeight="700">Large Bowel (LBO)</text>
          <path d="M 272 230 L 272 138 L 404 138 L 404 230" fill="none" stroke="#E5E7EB" strokeWidth="14" strokeDasharray="16 6" />
          <text x="338" y="268" textAnchor="middle" fill="#FCD34D" fontSize="11.5" fontWeight="700">• Peripheral frame</text>
          <text x="338" y="290" textAnchor="middle" fill="#FCD34D" fontSize="11.5">• Haustra (Partial folds)</text>
          <text x="338" y="312" textAnchor="middle" fill="#FCA5A5" fontSize="11">Cecum &gt; 10–12cm = Danger!</text>
          <text x="338" y="340" textAnchor="middle" fill="#6EE7B7" fontSize="11">Cancer #1, Volvulus #2</text>

          <rect x="448" y="80" width="188" height="285" rx="8" fill="#111827" stroke="#9E7316" strokeWidth="2" />
          <text x="542" y="106" textAnchor="middle" fill="#FDE68A" fontSize="13" fontWeight="700">Sigmoid Volvulus</text>
          <ellipse cx="524" cy="185" rx="22" ry="48" fill="none" stroke="#FDE68A" strokeWidth="3.5" transform="rotate(14 524 185)" />
          <ellipse cx="560" cy="185" rx="22" ry="48" fill="none" stroke="#FDE68A" strokeWidth="3.5" transform="rotate(14 560 185)" />
          <text x="542" y="268" textAnchor="middle" fill="#FDE68A" fontSize="12" fontWeight="700">Coffee Bean Sign</text>
          <text x="542" y="290" textAnchor="middle" fill="#D1D5DB" fontSize="11">Points to RUQ</text>
          <text x="542" y="315" textAnchor="middle" fill="#6EE7B7" fontSize="11">Rx: Flatus tube / Scope</text>
          <text x="542" y="335" textAnchor="middle" fill="#FCA5A5" fontSize="11">(OR if ischemic/perforated)</text>

          <rect x="652" y="80" width="188" height="285" rx="8" fill="#111827" stroke="#DC2626" strokeWidth="2" />
          <text x="746" y="106" textAnchor="middle" fill="#FCA5A5" fontSize="13" fontWeight="700">Perforated Ulcer</text>
          <path d="M 680 182 Q 746 142 812 182" fill="none" stroke="#9CA3AF" strokeWidth="3" />
          <path d="M 702 162 Q 746 135 790 162" fill="#FDE68A" opacity="0.85" />
          <text x="746" y="268" textAnchor="middle" fill="#FCA5A5" fontSize="11.5" fontWeight="700">Air Under Diaphragm</text>
          <text x="746" y="290" textAnchor="middle" fill="#D1D5DB" fontSize="11">Erect CXR (10–15 min)</text>
          <text x="746" y="315" textAnchor="middle" fill="#D1D5DB" fontSize="11">Board-like rigidity</text>
          <text x="746" y="340" textAnchor="middle" fill="#FCA5A5" fontSize="11" fontWeight="700">Rx: Urgent Laparotomy</text>
        </DiagramFrame>
      );

    case 'surg_atls_trauma':
      return (
        <DiagramFrame title="ATLS Primary Survey (ABCDE) & Trauma Emergencies">
          <rect x="40" y="80" width="800" height="295" rx="10" fill="#FFFFFF" stroke="#9E7316" />
          <text x="440" y="108" textAnchor="middle" fill="#991B1B" fontSize="15" fontWeight="700">Treat Greatest Threat to Life First (Do NOT wait for scans in unstable patients!)</text>
          <rect x="60" y="128" width="142" height="225" rx="8" fill="#FEE2E2" stroke="#DC2626" />
          <text x="131" y="156" textAnchor="middle" fill="#991B1B" fontSize="16" fontWeight="700">A — Airway</text>
          <text x="70" y="184" fill="#241C0B" fontSize="11.5">• Talk to patient</text>
          <text x="70" y="206" fill="#241C0B" fontSize="11.5">• Jaw thrust + C-Spine</text>
          <text x="70" y="228" fill="#241C0B" fontSize="11.5">• Intubate if GCS ≤ 8</text>

          <rect x="214" y="128" width="142" height="225" rx="8" fill="#FEF3C7" stroke="#D97706" />
          <text x="285" y="156" textAnchor="middle" fill="#92400E" fontSize="16" fontWeight="700">B — Breathing</text>
          <text x="224" y="184" fill="#241C0B" fontSize="11.5">• Tension PTX → Decompress</text>
          <text x="224" y="206" fill="#241C0B" fontSize="11.5">• Open PTX → 3-side dressing</text>
          <text x="224" y="228" fill="#241C0B" fontSize="11.5">• Massive Hemothorax → Drain</text>

          <rect x="368" y="128" width="142" height="225" rx="8" fill="#EFF6FF" stroke="#1E40AF" />
          <text x="439" y="156" textAnchor="middle" fill="#1E40AF" fontSize="16" fontWeight="700">C — Circulation</text>
          <text x="378" y="184" fill="#241C0B" fontSize="11.5">• 2 Wide-bore IV + Blood</text>
          <text x="378" y="206" fill="#241C0B" fontSize="11.5">• eFAST Ultrasound</text>
          <text x="378" y="228" fill="#241C0B" fontSize="11.5">• Shock: Warm/Cold, HR</text>

          <rect x="522" y="128" width="142" height="225" rx="8" fill="#ECFDF5" stroke="#059669" />
          <text x="593" y="156" textAnchor="middle" fill="#065F46" fontSize="16" fontWeight="700">D — Disability</text>
          <text x="532" y="184" fill="#241C0B" fontSize="11.5">• GCS (E4 V5 M6)</text>
          <text x="532" y="206" fill="#241C0B" fontSize="11.5">• Pupils reactivity</text>
          <text x="532" y="228" fill="#241C0B" fontSize="11.5">• Check Glucose!</text>

          <rect x="676" y="128" width="142" height="225" rx="8" fill="#F5F3FF" stroke="#6D28D9" />
          <text x="747" y="156" textAnchor="middle" fill="#5B21B6" fontSize="16" fontWeight="700">E — Exposure</text>
          <text x="686" y="184" fill="#241C0B" fontSize="11.5">• Full head-to-toe</text>
          <text x="686" y="206" fill="#241C0B" fontSize="11.5">• Log-roll spine check</text>
          <text x="686" y="228" fill="#241C0B" fontSize="11.5">• Prevent Hypothermia</text>

          <text x="440" y="328" textAnchor="middle" fill="#991B1B" fontSize="12.5" fontWeight="700">
            5 Sites of Hidden Blood Loss (&ldquo;Blood on the floor and four more&rdquo;): Chest, Abdomen, Pelvis, Femur, External
          </text>
        </DiagramFrame>
      );

    case 'surg_biliary_tree':
      return (
        <DiagramFrame title="Biliary Tree Pathology, Charcot's Triad & Courvoisier's Law">
          {/* Gallbladder & Ducts */}
          <ellipse cx="145" cy="175" rx="45" ry="62" fill="#ECFDF5" stroke="#059669" strokeWidth="3" transform="rotate(-25 145 175)" />
          <text x="145" y="178" textAnchor="middle" fill="#065F46" fontSize="12" fontWeight="700">Gallbladder</text>
          <path d="M 185 150 L 265 190 L 265 320" fill="none" stroke="#059669" strokeWidth="8" />
          <line x1="265" y1="95" x2="265" y2="190" stroke="#059669" strokeWidth="8" />
          <text x="285" y="130" fill="#241C0B" fontSize="12" fontWeight="700">CHD → CBD</text>
          {/* Pancreas Head */}
          <rect x="280" y="245" width="120" height="65" rx="18" fill="#FEF3C7" stroke="#D97706" strokeWidth="2" />
          <text x="340" y="282" textAnchor="middle" fill="#92400E" fontSize="12" fontWeight="700">Pancreas Head</text>

          <rect x="435" y="80" width="405" height="295" rx="10" fill="#FFFFFF" stroke="#9E7316" />
          <text x="637" y="108" textAnchor="middle" fill="#7D5A0E" fontSize="15" fontWeight="700">Clinical Distinctions (الجراحة السريرية)</text>
          <text x="452" y="140" fill="#065F46" fontSize="13" fontWeight="700">1. Acute Cholecystitis (Stone in Cystic Duct):</text>
          <text x="462" y="162" fill="#241C0B" fontSize="12">RUQ pain &gt;6h + Fever + Murphy&apos;s (+) → US → Lap Chole</text>
          <text x="452" y="194" fill="#991B1B" fontSize="13" fontWeight="700">2. Ascending Cholangitis (Obstruction + Infection):</text>
          <text x="462" y="216" fill="#241C0B" fontSize="12">Charcot (Fever + Jaundice + RUQ) | Reynolds (+Shock+Confusion) → ERCP!</text>
          <text x="452" y="248" fill="#B45309" fontSize="13" fontWeight="700">3. Courvoisier&apos;s Law (Painless Jaundice + Palpable GB):</text>
          <text x="462" y="270" fill="#241C0B" fontSize="12">Think Pancreatic Head / Ampullary Malignancy (NOT gallstones!)</text>
          <text x="452" y="302" fill="#1E40AF" fontSize="13" fontWeight="700">4. Acute Pancreatitis (Amylase/Lipase ≥ 3×):</text>
          <text x="462" y="324" fill="#241C0B" fontSize="12">Cullen &amp; Grey Turner signs = Hemorrhagic pancreatitis; Rx: Aggressive IV fluids</text>
        </DiagramFrame>
      );

    case 'peds_iraqi_epi':
      return (
        <DiagramFrame title="Iraqi EPI Immunization Schedule (جدول اللقاحات العراقي المعتمد)">
          <rect x="35" y="75" width="810" height="310" rx="10" fill="#FFFFFF" stroke="#9E7316" />
          <text x="440" y="102" textAnchor="middle" fill="#7D5A0E" fontSize="15" fontWeight="700">Ministry of Health Iraq — Expanded Program on Immunization (EPI)</text>
          {[
            {age: 'Birth (عند الولادة)', vac: 'BCG (سل) + OPV-0 (شلل فموي) + HepB-0 (التهاب الكبد ب)', bg: '#EFF6FF'},
            {age: '2 Months (شهران)', vac: 'Hexavalent/Pentavalent (DTP-HepB-Hib-IPV) + OPV + Rota + PCV', bg: '#ECFDF5'},
            {age: '4 Months (٤ أشهر)', vac: 'Pentavalent/Hexavalent + OPV + Rotavirus + PCV', bg: '#FFFBEB'},
            {age: '6 Months (٦ أشهر)', vac: 'Hexavalent/Pentavalent + OPV + PCV', bg: '#EFF6FF'},
            {age: '9 Months (٩ أشهر)', vac: 'Measles Monovalent (الحصبة المنفردة) + Vitamin A', bg: '#ECFDF5'},
            {age: '12 Months (سنة)', vac: 'MMR-1 (الحصبة والنكاف والحصبة الألمانية)', bg: '#FFFBEB'},
            {age: '18 Months + School', vac: 'MMR-2 + Booster DTP-Hib-OPV (+ Pre-school DTP/OPV 4–6y)', bg: '#FEE2E2'},
          ].map((row, idx) => (
            <g key={row.age}>
              <rect x="52" y={116 + idx * 36} width="776" height="30" rx="5" fill={row.bg} stroke="#E5D9AD" />
              <text x="68" y={136 + idx * 36} fill="#7D5A0E" fontSize="12" fontWeight="700">{row.age}</text>
              <text x="275" y={136 + idx * 36} fill="#241C0B" fontSize="12">{row.vac}</text>
            </g>
          ))}
        </DiagramFrame>
      );

    case 'peds_dehydration_who':
      return (
        <DiagramFrame title="WHO Pediatric Dehydration Plans (A / B / C) & Infant Emergencies">
          <rect x="40" y="78" width="250" height="190" rx="8" fill="#ECFDF5" stroke="#059669" />
          <text x="165" y="104" textAnchor="middle" fill="#065F46" fontSize="14" fontWeight="700">Plan A: No Dehydration</text>
          <text x="55" y="132" fill="#241C0B" fontSize="12">• Alert, normal eyes &amp; tears</text>
          <text x="55" y="156" fill="#241C0B" fontSize="12">• Drinks normally, skin goes back fast</text>
          <text x="55" y="186" fill="#065F46" fontSize="12" fontWeight="700">Rx Home: Continue feeding +</text>
          <text x="55" y="208" fill="#065F46" fontSize="12">ORS after each loose stool + Zinc</text>

          <rect x="315" y="78" width="250" height="190" rx="8" fill="#FEF3C7" stroke="#D97706" />
          <text x="440" y="104" textAnchor="middle" fill="#92400E" fontSize="14" fontWeight="700">Plan B: Some Dehydration</text>
          <text x="330" y="132" fill="#241C0B" fontSize="12">• Restless/irritable, sunken eyes</text>
          <text x="330" y="156" fill="#241C0B" fontSize="12">• Drinks eagerly, skin pinch slow (&lt;2s)</text>
          <text x="330" y="186" fill="#92400E" fontSize="12" fontWeight="700">Rx Clinic: ORS 75 ml/kg over 4 hrs</text>
          <text x="330" y="208" fill="#92400E" fontSize="12">+ Zinc 10–20mg/d × 10–14 days</text>

          <rect x="590" y="78" width="250" height="190" rx="8" fill="#FEE2E2" stroke="#DC2626" />
          <text x="715" y="104" textAnchor="middle" fill="#991B1B" fontSize="14" fontWeight="700">Plan C: Severe Dehydration</text>
          <text x="605" y="132" fill="#241C0B" fontSize="12">• Lethargic/unconscious, unable to drink</text>
          <text x="605" y="156" fill="#241C0B" fontSize="12">• Skin pinch VERY slow (&gt;2s)</text>
          <text x="605" y="186" fill="#991B1B" fontSize="12" fontWeight="700">Rx IV: 100 ml/kg Ringer&apos;s Lactate:</text>
          <text x="605" y="208" fill="#991B1B" fontSize="11.5">&lt;12m: 30ml/kg (1h) + 70ml/kg (5h)</text>
          <text x="605" y="226" fill="#991B1B" fontSize="11.5">≥12m: 30ml/kg (30m) + 70ml/kg (2.5h)</text>

          <rect x="40" y="282" width="800" height="104" rx="8" fill="#FFFFFF" stroke="#9E7316" />
          <text x="440" y="308" textAnchor="middle" fill="#7D5A0E" fontSize="14" fontWeight="700">Key Ward Distinctions: Pyloric Stenosis vs Intussusception</text>
          <text x="58" y="336" fill="#241C0B" fontSize="12.5">• Pyloric Stenosis (3–6w): Projectile NON-bilious vomiting + Olive mass + Hypochloremic Hypokalemic Alkalosis</text>
          <text x="58" y="362" fill="#241C0B" fontSize="12.5">• Intussusception (6–18m): Episodic screaming + Red currant jelly stool + Target sign on US → Air/Saline Enema</text>
        </DiagramFrame>
      );

    case 'peds_chd_tof':
      return (
        <DiagramFrame title="Tetralogy of Fallot (TOF) & Pediatric Upper Airway (Croup vs Epiglottitis)">
          <rect x="40" y="78" width="400" height="298" rx="10" fill="#EFF6FF" stroke="#1E40AF" />
          <text x="240" y="106" textAnchor="middle" fill="#1E40AF" fontSize="15" fontWeight="700">Tetralogy of Fallot — PROVe (Cyanotic R→L)</text>
          <text x="58" y="136" fill="#241C0B" fontSize="12.5" fontWeight="700">1. Pulmonary Stenosis (Determines severity!)</text>
          <text x="58" y="160" fill="#241C0B" fontSize="12.5" fontWeight="700">2. RVH (Boot-shaped heart on CXR)</text>
          <text x="58" y="184" fill="#241C0B" fontSize="12.5" fontWeight="700">3. Overriding Aorta</text>
          <text x="58" y="208" fill="#241C0B" fontSize="12.5" fontWeight="700">4. VSD (Large non-restrictive)</text>
          <rect x="58" y="228" width="365" height="126" rx="8" fill="#FFFFFF" stroke="#93C5FD" />
          <text x="240" y="254" textAnchor="middle" fill="#991B1B" fontSize="13" fontWeight="700">Why Squatting / Knee-Chest Relieves Tet Spells:</text>
          <text x="72" y="278" fill="#241C0B" fontSize="12">↑ Systemic Vascular Resistance (SVR)</text>
          <text x="72" y="298" fill="#241C0B" fontSize="12">→ Decreases R→L shunt across VSD</text>
          <text x="72" y="318" fill="#065F46" fontSize="12" fontWeight="700">→ Forces more blood into lungs! (+ O2, Morphine)</text>

          <rect x="460" y="78" width="380" height="298" rx="10" fill="#FFFDF6" stroke="#DC2626" />
          <text x="650" y="106" textAnchor="middle" fill="#991B1B" fontSize="15" fontWeight="700">Croup vs Epiglottitis</text>
          <rect x="480" y="126" width="160" height="170" rx="8" fill="#ECFDF5" stroke="#059669" />
          <text x="560" y="150" textAnchor="middle" fill="#065F46" fontSize="13" fontWeight="700">Croup (Viral)</text>
          <text x="492" y="176" fill="#241C0B" fontSize="11.5">• Barking cough</text>
          <text x="492" y="198" fill="#241C0B" fontSize="11.5">• Stridor at rest/cry</text>
          <text x="492" y="220" fill="#065F46" fontSize="11.5" fontWeight="700">• Steeple Sign (X-ray)</text>
          <text x="492" y="244" fill="#241C0B" fontSize="11.5">Rx: Dexamethasone</text>
          <text x="492" y="264" fill="#241C0B" fontSize="11.5">+ Neb. Epinephrine</text>

          <rect x="658" y="126" width="165" height="170" rx="8" fill="#FEE2E2" stroke="#DC2626" />
          <text x="740" y="150" textAnchor="middle" fill="#991B1B" fontSize="13" fontWeight="700">Epiglottitis (HiB)</text>
          <text x="668" y="176" fill="#241C0B" fontSize="11.5">• Tripod position</text>
          <text x="668" y="198" fill="#241C0B" fontSize="11.5">• Drooling, No cough</text>
          <text x="668" y="220" fill="#991B1B" fontSize="11.5" fontWeight="700">• Thumbprint Sign</text>
          <text x="668" y="244" fill="#991B1B" fontSize="11" fontWeight="700">NO throat exam!</text>
          <text x="668" y="264" fill="#241C0B" fontSize="11.5">OR Intubation + Abx</text>

          <text x="650" y="346" textAnchor="middle" fill="#7D5A0E" fontSize="12" fontWeight="700">PDA kept open with PGE1; closed with Indomethacin/Ibuprofen</text>
        </DiagramFrame>
      );

    case 'peds_jaundice_bili':
      return (
        <DiagramFrame title="Neonatal Jaundice Timeline & RDS Management">
          <rect x="40" y="80" width="250" height="205" rx="8" fill="#FEE2E2" stroke="#DC2626" />
          <text x="165" y="106" textAnchor="middle" fill="#991B1B" fontSize="14" fontWeight="700">Day 1 (&lt; 24 Hours): ALWAYS Pathological</text>
          <text x="55" y="136" fill="#241C0B" fontSize="12">• Rh / ABO Incompatibility</text>
          <text x="55" y="160" fill="#991B1B" fontSize="12" fontWeight="700">• G6PD Deficiency (شائع بالعراق)</text>
          <text x="55" y="184" fill="#241C0B" fontSize="12">• Congenital Infections (TORCH)</text>
          <text x="55" y="208" fill="#241C0B" fontSize="12">• Hereditary Spherocytosis</text>
          <text x="55" y="242" fill="#991B1B" fontSize="12" fontWeight="700">Rx: Urgent Phototherapy / Exchange</text>

          <rect x="315" y="80" width="250" height="205" rx="8" fill="#ECFDF5" stroke="#059669" />
          <text x="440" y="106" textAnchor="middle" fill="#065F46" fontSize="14" fontWeight="700">Days 2–7: Physiological / Breast</text>
          <text x="330" y="136" fill="#241C0B" fontSize="12">• Physiological: Peaks Day 3–4 (&lt;12)</text>
          <text x="330" y="160" fill="#241C0B" fontSize="12">• Breastfeeding Jaundice (1st week):</text>
          <text x="340" y="180" fill="#374151" fontSize="11.5">Inadequate intake → Encourage feeding</text>
          <text x="330" y="206" fill="#241C0B" fontSize="12">• Breast Milk Jaundice (Week 2+)</text>
          <text x="330" y="242" fill="#065F46" fontSize="12" fontWeight="700">Benign if Direct Bilirubin normal</text>

          <rect x="590" y="80" width="250" height="205" rx="8" fill="#FEF3C7" stroke="#D97706" />
          <text x="715" y="106" textAnchor="middle" fill="#92400E" fontSize="14" fontWeight="700">Prolonged (&gt; 14d Term / 21d Preterm)</text>
          <text x="605" y="136" fill="#991B1B" fontSize="12" fontWeight="700">Check Conjugated (Direct) Bilirubin!</text>
          <text x="605" y="162" fill="#241C0B" fontSize="12">• Pale clay stools + Dark urine:</text>
          <text x="615" y="184" fill="#991B1B" fontSize="12" fontWeight="700">Biliary Atresia → Kasai (&lt; 60 days!)</text>
          <text x="605" y="210" fill="#241C0B" fontSize="12">• Also check Congenital Hypothyroidism</text>

          <rect x="40" y="298" width="800" height="86" rx="8" fill="#FFFFFF" stroke="#9E7316" />
          <text x="440" y="324" textAnchor="middle" fill="#7D5A0E" fontSize="14" fontWeight="700">Neonatal RDS vs TTN (Preterm vs Elective C-Section)</text>
          <text x="58" y="350" fill="#241C0B" fontSize="12">• RDS (Surfactant def, &lt;34w): Ground glass + Air bronchogram → Antenatal Steroids + CPAP + Surfactant</text>
          <text x="58" y="370" fill="#241C0B" fontSize="12">• TTN (Retained lung fluid after C-section): Fluid in fissures, clears in 48–72h with supportive O2</text>
        </DiagramFrame>
      );

    case 'ecg_hypertrophy':
    default:
      return (
        <DiagramFrame title="ECG Chamber Hypertrophy & Clinical Patterns" ecgPaper>
          <rect x="40" y="78" width="385" height="295" rx="8" fill="#FFFFFF" fillOpacity="0.92" stroke="#1E40AF" />
          <text x="232" y="106" textAnchor="middle" fill="#1E40AF" fontSize="14" fontWeight="700">LVH & RVH Criteria</text>
          <text x="58" y="138" fill="#241C0B" fontSize="12.5" fontWeight="700">LVH (Sokolow-Lyon):</text>
          <text x="68" y="160" fill="#241C0B" fontSize="12">S wave in V1 + R wave in V5/V6 ≥ 35 mm</text>
          <text x="68" y="182" fill="#241C0B" fontSize="12">OR R wave in aVL &gt; 11 mm</text>
          <text x="58" y="216" fill="#241C0B" fontSize="12.5" fontWeight="700">RVH Criteria:</text>
          <text x="68" y="238" fill="#241C0B" fontSize="12">Dominant R wave in V1 (R &gt; S) + RAD</text>

          <rect x="455" y="78" width="385" height="295" rx="8" fill="#FFFFFF" fillOpacity="0.92" stroke="#059669" />
          <text x="647" y="106" textAnchor="middle" fill="#065F46" fontSize="14" fontWeight="700">Atrial Enlargement (Lead II & V1)</text>
          <text x="475" y="138" fill="#241C0B" fontSize="12.5" fontWeight="700">LAE (P-Mitrale): Bifid P in II &gt; 120ms</text>
          <text x="475" y="168" fill="#241C0B" fontSize="12.5" fontWeight="700">RAE (P-Pulmonale): Peaked P in II &gt; 2.5mm</text>
        </DiagramFrame>
      );
  }
}
