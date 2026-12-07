import React from 'react';

export type OsceDiagramId =
  | 'osce_axr_hernia'
  | 'osce_thyroid_neck'
  | 'osce_breast_triple'
  | 'osce_abpi_ulcer'
  | 'osce_liver_saag'
  | 'osce_cardio_murmurs'
  | 'osce_cxr_resp'
  | 'osce_neuro_ct'
  | 'osce_ctg_strip'
  | 'osce_pph_4ts'
  | 'osce_peds_dehydration'
  | 'osce_peds_growth_bili';

function OsceSvgFrame({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 880 400"
      className="w-full h-auto rounded-xl border border-[#D9A74A]/60 bg-[#FFFDF6]"
      role="img"
      aria-label={title}
    >
      <rect x="8" y="8" width="864" height="384" rx="10" fill="#FCF8E8" stroke="#E5D9AD" strokeWidth="1.5" />
      <rect x="16" y="16" width="848" height="36" rx="6" fill="#1E190E" />
      <text
        x="440"
        y="39"
        textAnchor="middle"
        fill="#FDE68A"
        fontSize="14"
        fontWeight="700"
        fontFamily="Inter, Arial, sans-serif"
      >
        {title}
      </text>
      {children}
    </svg>
  );
}

export function OsceDiagramView({diagramId}: {diagramId: OsceDiagramId}) {
  switch (diagramId) {
    case 'osce_axr_hernia':
      return (
        <OsceSvgFrame title="Surgical Radiology Test: Erect AXR & Inguinal Canal Landmarks">
          {/* Erect AXR Film Mockup */}
          <rect x="35" y="70" width="380" height="305" rx="10" fill="#0F172A" stroke="#334155" strokeWidth="2" />
          <text x="225" y="95" textAnchor="middle" fill="#93C5FD" fontSize="13" fontWeight="700">
            ERECT ABDOMINAL X-RAY (Small Bowel Obstruction)
          </text>
          {/* Diaphragm */}
          <path d="M 65 135 Q 145 105 225 132 Q 305 105 385 135" fill="none" stroke="#CBD5E1" strokeWidth="2.5" />
          {/* Multiple air-fluid levels */}
          {[
            {x: 95, y: 185, w: 95},
            {x: 245, y: 170, w: 105},
            {x: 130, y: 245, w: 110},
            {x: 260, y: 270, w: 90},
          ].map((lvl, idx) => (
            <g key={idx}>
              <path
                d={`M ${lvl.x} ${lvl.y} A ${lvl.w / 2} 28 0 0 1 ${lvl.x + lvl.w} ${lvl.y} Z`}
                fill="#1E293B"
                stroke="#E2E8F0"
                strokeWidth="2"
              />
              <line
                x1={lvl.x}
                y1={lvl.y}
                x2={lvl.x + lvl.w}
                y2={lvl.y}
                stroke="#FDE68A"
                strokeWidth="3"
              />
              {/* Valvulae conniventes markings */}
              <line x1={lvl.x + 25} y1={lvl.y - 18} x2={lvl.x + 25} y2={lvl.y} stroke="#94A3B8" strokeWidth="1.2" />
              <line x1={lvl.x + 55} y1={lvl.y - 22} x2={lvl.x + 55} y2={lvl.y} stroke="#94A3B8" strokeWidth="1.2" />
            </g>
          ))}
          <text x="225" y="335" textAnchor="middle" fill="#FDE68A" fontSize="12" fontWeight="700">
            Multiple Central Air-Fluid Levels (&gt;3) + Valvulae Conniventes
          </text>
          <text x="225" y="355" textAnchor="middle" fill="#94A3B8" fontSize="11">
            Diameter: Small Bowel &gt;3cm | Large Bowel &gt;6cm | Cecum &gt;9cm
          </text>

          {/* Right Panel: Inguinal vs Femoral */}
          <rect x="440" y="70" width="405" height="305" rx="10" fill="#FFFFFF" stroke="#D6C690" strokeWidth="1.5" />
          <text x="642" y="96" textAnchor="middle" fill="#8A6212" fontSize="14" fontWeight="700">
            Clinical Test: Inguinal vs Femoral &amp; Direct vs Indirect
          </text>
          <line x1="470" y1="190" x2="815" y2="235" stroke="#B45309" strokeWidth="5" />
          <text x="640" y="182" textAnchor="middle" fill="#B45309" fontSize="12" fontWeight="700">
            Inguinal Ligament (ASIS → Pubic Tubercle)
          </text>
          <circle cx="575" cy="155" r="24" fill="#DCFCE7" stroke="#16A34A" strokeWidth="2.5" />
          <text x="575" y="159" textAnchor="middle" fill="#065F46" fontSize="11" fontWeight="700">
            Inguinal
          </text>
          <text x="575" y="122" textAnchor="middle" fill="#065F46" fontSize="11">
            Above &amp; Medial to Pubic Tubercle
          </text>

          <circle cx="710" cy="265" r="24" fill="#FEE2E2" stroke="#DC2626" strokeWidth="2.5" />
          <text x="710" y="269" textAnchor="middle" fill="#991B1B" fontSize="11" fontWeight="700">
            Femoral
          </text>
          <text x="640" y="310" textAnchor="middle" fill="#991B1B" fontSize="11" fontWeight="700">
            Below &amp; Lateral to Pubic Tubercle (Highest Strangulation Risk!)
          </text>
          <text x="642" y="348" textAnchor="middle" fill="#241C0B" fontSize="11">
            Deep Ring Occlusion Test: Controlled = Indirect | Medial Bulge = Direct
          </text>
        </OsceSvgFrame>
      );

    case 'osce_thyroid_neck':
      return (
        <OsceSvgFrame title="Thyroid & Neck Lump OSCE: Triple Evaluation, TFTs Panel & Pemberton Sign">
          <rect x="35" y="70" width="390" height="305" rx="10" fill="#FFFFFF" stroke="#D6C690" />
          <text x="230" y="96" textAnchor="middle" fill="#1E40AF" fontSize="14" fontWeight="700">
            Neck Mass Dynamic Clinical Tests
          </text>
          <rect x="55" y="114" width="350" height="68" rx="8" fill="#EFF6FF" stroke="#93C5FD" />
          <text x="72" y="138" fill="#1E40AF" fontSize="13" fontWeight="700">1. Swallowing Test (Water Sip)</text>
          <text x="72" y="160" fill="#1E293B" fontSize="12">Moves UP with deglutition → Thyroid / Thyroglossal cyst</text>

          <rect x="55" y="194" width="350" height="68" rx="8" fill="#ECFDF5" stroke="#6EE7B7" />
          <text x="72" y="218" fill="#065F46" fontSize="13" fontWeight="700">2. Tongue Protrusion Test</text>
          <text x="72" y="240" fill="#1E293B" fontSize="12">Moves UP → Thyroglossal Duct Cyst (attached to Hyoid)</text>

          <rect x="55" y="274" width="350" height="82" rx="8" fill="#FEF2F2" stroke="#FCA5A5" />
          <text x="72" y="298" fill="#991B1B" fontSize="13" fontWeight="700">3. Pemberton Sign + Percussion</text>
          <text x="72" y="320" fill="#1E293B" fontSize="12">Arms overhead 60s → Facial plethora &amp; stridor</text>
          <text x="72" y="340" fill="#991B1B" fontSize="11">Retrosternal Goiter → Dull percussion over Manubrium</text>

          {/* Right: Lab & Imaging Panel */}
          <rect x="445" y="70" width="400" height="305" rx="10" fill="#FFFFFF" stroke="#D6C690" />
          <text x="645" y="96" textAnchor="middle" fill="#8A6212" fontSize="14" fontWeight="700">
            TFTs Lab Panel &amp; Bethesda FNAC Workup
          </text>
          <rect x="465" y="115" width="360" height="52" rx="6" fill="#FFFBEB" stroke="#FCD34D" />
          <text x="480" y="138" fill="#92400E" fontSize="12" fontWeight="700">Primary Hyperthyroid: ↓↓TSH, ↑Free T4/T3 (+ TRAb = Graves)</text>
          <text x="480" y="156" fill="#5C4B24" fontSize="11">Radioiodine Uptake: Diffuse High (Graves) vs Hot Nodule vs Low (Thyroiditis)</text>

          <rect x="465" y="178" width="360" height="52" rx="6" fill="#EFF6FF" stroke="#BFDBFE" />
          <text x="480" y="201" fill="#1E40AF" fontSize="12" fontWeight="700">Primary Hypothyroid: ↑↑TSH, ↓Free T4 (+ Anti-TPO = Hashimoto)</text>
          <text x="480" y="219" fill="#5C4B24" fontSize="11">Check Vocal Cords by Indirect Laryngoscopy pre-op!</text>

          <rect x="465" y="242" width="360" height="114" rx="8" fill="#FEF2F2" stroke="#DC2626" />
          <text x="645" y="266" textAnchor="middle" fill="#991B1B" fontSize="13" fontWeight="700">
            Post-Thyroidectomy Emergency Protocol
          </text>
          <text x="480" y="290" fill="#1E293B" fontSize="12">• Neck Hematoma + Stridor → Open sutures IMMEDIATELY at bedside!</text>
          <text x="480" y="312" fill="#1E293B" fontSize="12">• Hypocalcemia (Chvostek/Trousseau) → IV Calcium Gluconate</text>
          <text x="480" y="334" fill="#1E293B" fontSize="12">• RLN Injury → Hoarseness (Unilateral) / Airway Obstruction (Bilateral)</text>
        </OsceSvgFrame>
      );

    case 'osce_breast_triple':
      return (
        <OsceSvgFrame title="Breast Lump OSCE: Triple Assessment & BI-RADS Diagnostic Chart">
          <rect x="35" y="75" width="810" height="90" rx="10" fill="#EFF6FF" stroke="#1E40AF" strokeWidth="1.5" />
          <text x="440" y="102" textAnchor="middle" fill="#1E40AF" fontSize="15" fontWeight="700">
            GOLDEN RULE: Triple Assessment (100% Diagnostic Sensitivity When Concordant)
          </text>
          <text x="175" y="140" textAnchor="middle" fill="#1E293B" fontSize="13" fontWeight="700">
            1. Clinical History &amp; Exam
          </text>
          <text x="440" y="140" textAnchor="middle" fill="#1E293B" fontSize="13" fontWeight="700">
            2. Imaging (USS &lt;35y | Mammogram ≥35y)
          </text>
          <text x="705" y="140" textAnchor="middle" fill="#1E293B" fontSize="13" fontWeight="700">
            3. Tissue Biopsy (Core Tru-Cut / FNAC)
          </text>

          {/* Left: Benign vs Malignant */}
          <rect x="35" y="182" width="390" height="195" rx="10" fill="#FFFFFF" stroke="#D6C690" />
          <text x="230" y="208" textAnchor="middle" fill="#8A6212" fontSize="14" fontWeight="700">
            Clinical Palpation Differentiation
          </text>
          <text x="55" y="236" fill="#065F46" fontSize="12" fontWeight="700">Fibroadenoma (&quot;Breast Mouse&quot;, Age 15–30):</text>
          <text x="55" y="256" fill="#374151" fontSize="12">Well-defined, smooth, firm, rubbery, highly mobile, non-tender.</text>
          <text x="55" y="288" fill="#991B1B" fontSize="12" fontWeight="700">Carcinoma (Age &gt;40, Postmenopausal):</text>
          <text x="55" y="308" fill="#374151" fontSize="12">Hard, irregular, ill-defined, tethered to skin/chest wall,</text>
          <text x="55" y="328" fill="#374151" fontSize="12">Peau d&apos;orange (lymphatic block), nipple inversion/bloody discharge,</text>
          <text x="55" y="348" fill="#991B1B" fontSize="12">Fixed ipsilateral axillary lymphadenopathy.</text>

          {/* Right: BI-RADS */}
          <rect x="445" y="182" width="400" height="195" rx="10" fill="#FFFFFF" stroke="#D6C690" />
          <text x="645" y="208" textAnchor="middle" fill="#991B1B" fontSize="14" fontWeight="700">
            Mammogram Signs &amp; BI-RADS Categories
          </text>
          <text x="465" y="236" fill="#1E293B" fontSize="12">• Malignant Signs: Spiculated mass + Clustered Microcalcifications</text>
          <text x="465" y="262" fill="#1E293B" fontSize="12">• BI-RADS 1–2: Negative / Benign → Routine follow-up</text>
          <text x="465" y="286" fill="#B45309" fontSize="12" fontWeight="700">• BI-RADS 3: Probably Benign (&lt;2%) → 6-mo short surveillance</text>
          <text x="465" y="310" fill="#DC2626" fontSize="12" fontWeight="700">• BI-RADS 4–5: Suspicious / Highly Suggestive → Core Biopsy!</text>
          <text x="465" y="338" fill="#065F46" fontSize="12" fontWeight="700">• Receptor Panel: ER, PR, HER2 (+ BRCA1/2 if family history)</text>
        </OsceSvgFrame>
      );

    case 'osce_abpi_ulcer':
      return (
        <OsceSvgFrame title="Peripheral Vascular OSCE: ABPI Doppler Test & Arterial vs Venous Ulcer">
          <rect x="35" y="75" width="390" height="300" rx="10" fill="#FFFFFF" stroke="#D6C690" />
          <text x="230" y="102" textAnchor="middle" fill="#1E40AF" fontSize="14" fontWeight="700">
            ABPI = Highest Ankle SBP / Highest Brachial SBP
          </text>
          {[
            {rng: '> 1.3', desc: 'Calcified incompressible vessels (DM)', col: '#FEF3C7', txt: '#92400E', y: 122},
            {rng: '0.9 – 1.2', desc: 'Normal Arterial Perfusion', col: '#DCFCE7', txt: '#065F46', y: 170},
            {rng: '0.5 – 0.89', desc: 'Mild-Moderate PAD (Claudication)', col: '#FFF7ED', txt: '#B45309', y: 218},
            {rng: '< 0.5', desc: 'Critical Limb Ischemia (Rest pain/Gangrene)', col: '#FEE2E2', txt: '#991B1B', y: 266},
          ].map((row) => (
            <g key={row.rng}>
              <rect x="55" y={row.y} width="350" height="40" rx="6" fill={row.col} />
              <text x="70" y={row.y + 25} fill={row.txt} fontSize="13" fontWeight="700">
                {row.rng} : {row.desc}
              </text>
            </g>
          ))}
          <text x="230" y="340" textAnchor="middle" fill="#991B1B" fontSize="12" fontWeight="700">
            ⚠ NEVER apply compression stockings if ABPI &lt; 0.8!
          </text>

          <rect x="445" y="75" width="400" height="300" rx="10" fill="#FFFFFF" stroke="#D6C690" />
          <text x="645" y="102" textAnchor="middle" fill="#8A6212" fontSize="14" fontWeight="700">
            Bedside Tests: Buerger&apos;s Angle &amp; Ulcer Matrix
          </text>
          <text x="465" y="135" fill="#1E293B" fontSize="12" fontWeight="700">Buerger&apos;s Test (Critical Ischemia):</text>
          <text x="465" y="156" fill="#374151" fontSize="12">1. Elevate leg 45° for 1 min → Pallor (&lt;20° = severe!)</text>
          <text x="465" y="176" fill="#374151" fontSize="12">2. Hang leg over edge → Reactive Hyperemia (&quot;Sunset foot&quot;)</text>

          <line x1="465" y1="196" x2="825" y2="196" stroke="#E5D9AD" />
          <text x="465" y="222" fill="#991B1B" fontSize="12" fontWeight="700">Arterial Ulcer: Toes/heel, punched-out, painful, cold limb, no pulses</text>
          <text x="465" y="252" fill="#1E40AF" fontSize="12" fontWeight="700">Venous Ulcer: Gaiter area (Medial malleolus), shallow, hemosiderin, warm</text>
          <text x="465" y="282" fill="#065F46" fontSize="12" fontWeight="700">Neuropathic Ulcer: Plantar pressure heads, painless, warm, bounding pulse</text>
          <text x="465" y="320" fill="#8A6212" fontSize="12" fontWeight="700">Duplex Ultrasound + CT Angiography confirm anatomy pre-revascularization.</text>
        </OsceSvgFrame>
      );

    case 'osce_liver_saag':
      return (
        <OsceSvgFrame title="Hepatology OSCE: Diagnostic Paracentesis (SAAG), SBP & Child-Pugh Score">
          <rect x="35" y="75" width="405" height="300" rx="10" fill="#FFFFFF" stroke="#D6C690" />
          <text x="237" y="102" textAnchor="middle" fill="#1E40AF" fontSize="14" fontWeight="700">
            SAAG = Serum Albumin − Ascitic Albumin
          </text>
          <rect x="55" y="120" width="365" height="92" rx="8" fill="#EFF6FF" stroke="#93C5FD" />
          <text x="70" y="145" fill="#1E40AF" fontSize="13" fontWeight="700">SAAG ≥ 1.1 g/dL (Portal Hypertension):</text>
          <text x="70" y="167" fill="#1E293B" fontSize="12">Cirrhosis, Heart Failure, Budd-Chiari, Constrictive Pericarditis</text>
          <text x="70" y="188" fill="#047857" fontSize="11" fontWeight="700">Ascitic Protein &lt;2.5 = Cirrhosis | &gt;2.5 = Cardiac / Budd-Chiari</text>

          <rect x="55" y="224" width="365" height="68" rx="8" fill="#FFF7ED" stroke="#FCD34D" />
          <text x="70" y="248" fill="#B45309" fontSize="13" fontWeight="700">SAAG &lt; 1.1 g/dL (No Portal HTN):</text>
          <text x="70" y="270" fill="#1E293B" fontSize="12">TB Peritonitis, Peritoneal Carcinomatosis, Nephrotic, Pancreatitis</text>

          <rect x="55" y="302" width="365" height="58" rx="8" fill="#FEE2E2" stroke="#DC2626" />
          <text x="237" y="327" textAnchor="middle" fill="#991B1B" fontSize="12" fontWeight="700">
            SBP Diagnosis: Ascitic Neutrophils (PMN) ≥ 250 cells/mm³
          </text>
          <text x="237" y="346" textAnchor="middle" fill="#7F1D1D" fontSize="11">
            Treat immediately: IV Cefotaxime + IV Albumin (1.5g/kg D1, 1g/kg D3)
          </text>

          <rect x="458" y="75" width="387" height="300" rx="10" fill="#FFFFFF" stroke="#D6C690" />
          <text x="651" y="102" textAnchor="middle" fill="#8A6212" fontSize="14" fontWeight="700">
            Child-Pugh Score (ABCDE) &amp; Physical Stigmata
          </text>
          <text x="476" y="135" fill="#1E293B" fontSize="12" fontWeight="700">A - Albumin (&gt;3.5 | 2.8–3.5 | &lt;2.8 g/dL)</text>
          <text x="476" y="160" fill="#1E293B" fontSize="12" fontWeight="700">B - Bilirubin (&lt;2 | 2–3 | &gt;3 mg/dL)</text>
          <text x="476" y="185" fill="#1E293B" fontSize="12" fontWeight="700">C - Coagulation INR (&lt;1.7 | 1.7–2.3 | &gt;2.3)</text>
          <text x="476" y="210" fill="#1E293B" fontSize="12" fontWeight="700">D - Distension / Ascites (None | Mild | Tense)</text>
          <text x="476" y="235" fill="#1E293B" fontSize="12" fontWeight="700">E - Encephalopathy (None | Grade 1–2 | Grade 3–4)</text>
          <rect x="476" y="255" width="350" height="44" rx="6" fill="#ECFDF5" />
          <text x="651" y="281" textAnchor="middle" fill="#065F46" fontSize="12" fontWeight="700">
            Class A: 5–6 pts | Class B: 7–9 pts | Class C: 10–15 pts
          </text>
          <text x="476" y="324" fill="#5C4B24" fontSize="11">
            Hands: Palmar erythema, Asterixis, Leuconychia, Clubbing, Dupuytren
          </text>
          <text x="476" y="346" fill="#5C4B24" fontSize="11">
            Diuretics Ratio: Spironolactone 100mg : Furosemide 40mg
          </text>
        </OsceSvgFrame>
      );

    case 'osce_cardio_murmurs':
      return (
        <OsceSvgFrame title="Cardiovascular OSCE: Valvular Murmur Auscultation & Maneuvers">
          <rect x="35" y="75" width="810" height="135" rx="10" fill="#FFFFFF" stroke="#D6C690" />
          <text x="440" y="100" textAnchor="middle" fill="#991B1B" fontSize="14" fontWeight="700">
            Cardiac Cycle Timing: S1 (AV Valves Close) → Systole → S2 (Semilunar Close) → Diastole
          </text>
          {/* Murmur waveforms */}
          <rect x="60" y="118" width="175" height="75" rx="8" fill="#FEE2E2" stroke="#DC2626" />
          <text x="147" y="142" textAnchor="middle" fill="#991B1B" fontSize="12" fontWeight="700">Aortic Stenosis (AS)</text>
          <text x="147" y="160" textAnchor="middle" fill="#1E293B" fontSize="11">Crescendo-Decrescendo</text>
          <text x="147" y="178" textAnchor="middle" fill="#7F1D1D" fontSize="10">R 2nd ICS → Carotids | SAD triad</text>

          <rect x="255" y="118" width="175" height="75" rx="8" fill="#EFF6FF" stroke="#1E40AF" />
          <text x="342" y="142" textAnchor="middle" fill="#1E40AF" fontSize="12" fontWeight="700">Mitral Regurg (MR)</text>
          <text x="342" y="160" textAnchor="middle" fill="#1E293B" fontSize="11">Holosystolic (Flat)</text>
          <text x="342" y="178" textAnchor="middle" fill="#1E3A8A" fontSize="10">Apex → Left Axilla (L lateral)</text>

          <rect x="450" y="118" width="175" height="75" rx="8" fill="#ECFDF5" stroke="#047857" />
          <text x="537" y="142" textAnchor="middle" fill="#065F46" fontSize="12" fontWeight="700">Aortic Regurg (AR)</text>
          <text x="537" y="160" textAnchor="middle" fill="#1E293B" fontSize="11">Early Diastolic Decrescendo</text>
          <text x="537" y="178" textAnchor="middle" fill="#065F46" fontSize="10">L 3rd ICS Lean Forward + Exp</text>

          <rect x="645" y="118" width="175" height="75" rx="8" fill="#FFFBEB" stroke="#B45309" />
          <text x="732" y="142" textAnchor="middle" fill="#B45309" fontSize="12" fontWeight="700">Mitral Stenosis (MS)</text>
          <text x="732" y="160" textAnchor="middle" fill="#1E293B" fontSize="11">Opening Snap + Mid-Diastolic</text>
          <text x="732" y="178" textAnchor="middle" fill="#92400E" fontSize="10">Bell @ Apex (L lateral + Exp)</text>

          <rect x="35" y="226" width="810" height="148" rx="10" fill="#FFFFFF" stroke="#D6C690" />
          <text x="440" y="252" textAnchor="middle" fill="#8A6212" fontSize="14" fontWeight="700">
            OSCE Dynamic Bedside Maneuvers &amp; Infective Endocarditis Signs
          </text>
          <text x="60" y="280" fill="#1E293B" fontSize="12">• RILE Rule: Right-sided murmurs louder on Inspiration; Left-sided louder on Expiration.</text>
          <text x="60" y="304" fill="#1E293B" fontSize="12">• Valsalva / Standing ↓ Preload → Decreases AS/MR/AR, but INCREASES HOCM &amp; MVP click earlier!</text>
          <text x="60" y="328" fill="#1E293B" fontSize="12">• Peripheral Signs: Clubbing, Splinter hemorrhages, Osler nodes (painful), Janeway lesions (painless).</text>
          <text x="60" y="352" fill="#991B1B" fontSize="12" fontWeight="700">• Collapsing Pulse (Water-hammer) + Wide Pulse Pressure → Severe Aortic Regurgitation!</text>
        </OsceSvgFrame>
      );

    case 'osce_cxr_resp':
      return (
        <OsceSvgFrame title="Respiratory OSCE: Chest X-Ray & Pleural Effusion (Light's Criteria)">
          <rect x="35" y="72" width="410" height="302" rx="10" fill="#0F172A" stroke="#334155" />
          <text x="240" y="96" textAnchor="middle" fill="#93C5FD" fontSize="13" fontWeight="700">
            CXR DIFFERENTIAL: EFFUSION vs PNEUMOTHORAX
          </text>
          {/* Left Chest: Pleural Effusion */}
          <rect x="55" y="114" width="175" height="215" rx="8" fill="#1E293B" stroke="#64748B" />
          <path d="M 55 245 Q 145 275 230 220 L 230 329 L 55 329 Z" fill="#E2E8F0" opacity="0.9" />
          <text x="142" y="140" textAnchor="middle" fill="#E2E8F0" fontSize="12" fontWeight="700">Pleural Effusion</text>
          <text x="142" y="290" textAnchor="middle" fill="#0F172A" fontSize="11" fontWeight="700">Meniscus Sign</text>
          <text x="142" y="310" textAnchor="middle" fill="#0F172A" fontSize="10">Stony Dull + ↓BS</text>

          {/* Right Chest: Tension Pneumothorax */}
          <rect x="250" y="114" width="175" height="215" rx="8" fill="#020617" stroke="#DC2626" strokeWidth="2" />
          <ellipse cx="285" cy="215" rx="22" ry="50" fill="#475569" stroke="#CBD5E1" />
          <text x="337" y="140" textAnchor="middle" fill="#FCA5A5" fontSize="12" fontWeight="700">Pneumothorax</text>
          <text x="350" y="210" textAnchor="middle" fill="#FDE68A" fontSize="11" fontWeight="700">Jet Black</text>
          <text x="350" y="228" textAnchor="middle" fill="#FDE68A" fontSize="10">No Lung Markings</text>
          <text x="337" y="305" textAnchor="middle" fill="#FCA5A5" fontSize="10" fontWeight="700">Trachea Pushed Away</text>
          <text x="240" y="355" textAnchor="middle" fill="#FDE68A" fontSize="11">
            Tension Pneumothorax = CLINICAL DX → Needle Decompression 2nd/4th-5th ICS!
          </text>

          {/* Right: Light's Criteria */}
          <rect x="462" y="72" width="383" height="302" rx="10" fill="#FFFFFF" stroke="#D6C690" />
          <text x="653" y="98" textAnchor="middle" fill="#8A6212" fontSize="14" fontWeight="700">
            Light&apos;s Criteria: Exudate if ANY 1 of 3 Present
          </text>
          <rect x="480" y="118" width="347" height="105" rx="8" fill="#EFF6FF" stroke="#93C5FD" />
          <text x="495" y="144" fill="#1E40AF" fontSize="13" fontWeight="700">1. Pleural Protein / Serum Protein &gt; 0.5</text>
          <text x="495" y="170" fill="#1E40AF" fontSize="13" fontWeight="700">2. Pleural LDH / Serum LDH &gt; 0.6</text>
          <text x="495" y="196" fill="#1E40AF" fontSize="13" fontWeight="700">3. Pleural LDH &gt; 2/3 Upper Limit Normal Serum LDH</text>

          <rect x="480" y="236" width="347" height="60" rx="8" fill="#FFF7ED" stroke="#FCD34D" />
          <text x="495" y="259" fill="#92400E" fontSize="12" fontWeight="700">Exudates (Local): Pneumonia, TB (↑ADA), Malignancy, PE</text>
          <text x="495" y="280" fill="#065F46" fontSize="12" fontWeight="700">Transudates (Systemic): CHF, Cirrhosis, Nephrotic</text>

          <text x="653" y="328" textAnchor="middle" fill="#991B1B" fontSize="12" fontWeight="700">
            Empyema: pH &lt; 7.20, Glucose &lt; 40 mg/dL → Chest Tube Drainage!
          </text>
        </OsceSvgFrame>
      );

    case 'osce_neuro_ct':
      return (
        <OsceSvgFrame title="Neurology & Head Trauma OSCE: Non-Contrast CT Head & Intracranial Bleeds">
          <rect x="35" y="75" width="190" height="295" rx="10" fill="#0F172A" stroke="#334155" />
          <text x="130" y="100" textAnchor="middle" fill="#FDE68A" fontSize="13" fontWeight="700">Epidural (EDH)</text>
          <ellipse cx="130" cy="200" rx="68" ry="82" fill="#1E293B" stroke="#E2E8F0" strokeWidth="3" />
          <path d="M 192 145 Q 150 200 192 255 Z" fill="#F8FAFC" />
          <text x="130" y="305" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="700">Biconvex Lens</text>
          <text x="130" y="325" textAnchor="middle" fill="#93C5FD" fontSize="10">Middle Meningeal Artery</text>
          <text x="130" y="344" textAnchor="middle" fill="#FCA5A5" fontSize="10">Lucid Interval (Crosses suture X)</text>

          <rect x="240" y="75" width="190" height="295" rx="10" fill="#0F172A" stroke="#334155" />
          <text x="335" y="100" textAnchor="middle" fill="#FDE68A" fontSize="13" fontWeight="700">Subdural (SDH)</text>
          <ellipse cx="335" cy="200" rx="68" ry="82" fill="#1E293B" stroke="#E2E8F0" strokeWidth="3" />
          <path d="M 388 130 C 408 180, 405 245, 368 275 C 388 230, 392 175, 388 130 Z" fill="#F8FAFC" />
          <text x="335" y="305" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="700">Crescent / Banana</text>
          <text x="335" y="325" textAnchor="middle" fill="#93C5FD" fontSize="10">Bridging Cortical Veins</text>
          <text x="335" y="344" textAnchor="middle" fill="#FCA5A5" fontSize="10">Crosses Sutures (Elderly/Alcohol)</text>

          <rect x="445" y="75" width="190" height="295" rx="10" fill="#0F172A" stroke="#334155" />
          <text x="540" y="100" textAnchor="middle" fill="#FDE68A" fontSize="13" fontWeight="700">Subarachnoid (SAH)</text>
          <ellipse cx="540" cy="200" rx="68" ry="82" fill="#1E293B" stroke="#E2E8F0" strokeWidth="3" />
          <path d="M 540 168 L 552 190 L 575 198 L 550 212 L 540 235 L 530 212 L 505 198 L 528 190 Z" fill="#F8FAFC" />
          <text x="540" y="305" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="700">Star Pattern in Cisterns</text>
          <text x="540" y="325" textAnchor="middle" fill="#93C5FD" fontSize="10">Berry Aneurysm Rupture</text>
          <text x="540" y="344" textAnchor="middle" fill="#FCA5A5" fontSize="10">Thunderclap + Xanthochromia</text>

          <rect x="650" y="75" width="195" height="295" rx="10" fill="#FFFFFF" stroke="#D6C690" />
          <text x="747" y="100" textAnchor="middle" fill="#8A6212" fontSize="13" fontWeight="700">Acute Stroke Protocol</text>
          <text x="665" y="135" fill="#1E293B" fontSize="11" fontWeight="700">1. Urgent Non-Contrast CT:</text>
          <text x="665" y="155" fill="#374151" fontSize="11">Rules out hemorrhage FIRST!</text>
          <text x="665" y="185" fill="#1E40AF" fontSize="11" fontWeight="700">2. IV Thrombolysis (Alteplase):</text>
          <text x="665" y="205" fill="#374151" fontSize="11">Within 4.5 hours if no bleed</text>
          <text x="665" y="223" fill="#374151" fontSize="11">BP must be &lt; 185/110 mmHg</text>
          <text x="665" y="255" fill="#065F46" fontSize="11" fontWeight="700">3. Mechanical Thrombectomy:</text>
          <text x="665" y="275" fill="#374151" fontSize="11">Large vessel occlusion ≤ 24h</text>
          <text x="665" y="310" fill="#991B1B" fontSize="11" fontWeight="700">CT negative at 12h in SAH?</text>
          <text x="665" y="330" fill="#991B1B" fontSize="11">→ Do Lumbar Puncture!</text>
        </OsceSvgFrame>
      );

    case 'osce_ctg_strip':
      return (
        <OsceSvgFrame title="Obstetrics Test Panel: Fetal CTG Tracing (DR C BRAVADO)">
          <rect x="35" y="68" width="810" height="175" rx="8" fill="#FFFFFF" stroke="#E5D9AD" />
          {/* Normal Baseline 110-160 band */}
          <rect x="55" y="100" width="770" height="55" fill="#DCFCE7" opacity="0.65" />
          <text x="62" y="114" fill="#065F46" fontSize="10" fontWeight="700">160 bpm</text>
          <text x="62" y="152" fill="#065F46" fontSize="10" fontWeight="700">110 bpm</text>

          {/* FHR trace showing Acceleration then Late Deceleration */}
          <path
            d="M 110 128 L 150 125 L 185 130 L 220 122 L 260 100 L 295 103 L 330 128 L 370 126 L 420 130 L 460 128 L 520 165 L 575 182 L 640 165 L 690 130 L 760 128 L 810 126"
            fill="none"
            stroke="#1E40AF"
            strokeWidth="3"
          />
          <text x="275" y="88" textAnchor="middle" fill="#065F46" fontSize="11" fontWeight="700">
            Reassuring Acceleration (+15 bpm × 15s)
          </text>
          <text x="580" y="198" textAnchor="middle" fill="#DC2626" fontSize="11" fontWeight="700">
            Late Deceleration (Nadir AFTER Contraction Peak → Uteroplacental Insufficiency!)
          </text>

          {/* Uterine Contraction Curve */}
          <path
            d="M 110 228 L 410 228 Q 470 190 530 228 L 810 228"
            fill="none"
            stroke="#9E7316"
            strokeWidth="2.5"
          />
          <text x="470" y="215" textAnchor="middle" fill="#9E7316" fontSize="11" fontWeight="700">
            Contraction Peak
          </text>

          <rect x="35" y="256" width="810" height="122" rx="10" fill="#FFFFFF" stroke="#D6C690" />
          <text x="55" y="282" fill="#1E40AF" fontSize="12" fontWeight="700">
            DR C BRAVADO: Determine Risk · Contractions · Baseline Rate (110–160) · Variability (5–25 bpm) · Accelerations · Decelerations · Overall
          </text>
          <text x="55" y="308" fill="#065F46" fontSize="12">• Early Decel (mirrors contraction): Fetal head compression (Benign)</text>
          <text x="55" y="330" fill="#B45309" fontSize="12">• Variable Decel (abrupt V/W shape): Umbilical cord compression → Left lateral + stop Oxytocin</text>
          <text x="55" y="352" fill="#991B1B" fontSize="12" fontWeight="700">• Late / Reduced Variability / Sinusoidal (&lt;5 bpm): Urgent resuscitation + Fetal Blood Sample / Emergency C-Section</text>
        </OsceSvgFrame>
      );

    case 'osce_pph_4ts':
      return (
        <OsceSvgFrame title="Obstetric Emergency OSCE: Postpartum Hemorrhage (4 Ts) Stepwise Protocol">
          {[
            {t: 'TONE (70%)', sub: 'Uterine Atony', act: 'Bimanual Massage + Oxytocin + Ergometrine + Carboprost + TXA', col: '#FEE2E2', bd: '#DC2626', x: 35},
            {t: 'TRAUMA (20%)', sub: 'Lacerations / Rupture', act: 'Speculum Exam + Repair + Laparotomy if Rupture', col: '#FFF7ED', bd: '#D97706', x: 245},
            {t: 'TISSUE (10%)', sub: 'Retained Placenta', act: 'Explore Cavity + Manual Removal under Anesthesia', col: '#EFF6FF', bd: '#2563EB', x: 455},
            {t: 'THROMBIN (<1%)', sub: 'Coagulopathy / DIC', act: 'Check Fibrinogen + FFP / Cryoprecipitate / Platelets', col: '#ECFDF5', bd: '#059669', x: 665},
          ].map((box) => (
            <g key={box.t}>
              <rect x={box.x} y="75" width="180" height="145" rx="10" fill={box.col} stroke={box.bd} strokeWidth="2" />
              <text x={box.x + 90} y="102" textAnchor="middle" fill="#1E190E" fontSize="14" fontWeight="700">
                {box.t}
              </text>
              <text x={box.x + 90} y="126" textAnchor="middle" fill={box.bd} fontSize="12" fontWeight="700">
                {box.sub}
              </text>
              <text x={box.x + 90} y="156" textAnchor="middle" fill="#374151" fontSize="11">
                {box.act.slice(0, 26)}
              </text>
              <text x={box.x + 90} y="176" textAnchor="middle" fill="#374151" fontSize="11">
                {box.act.slice(26)}
              </text>
            </g>
          ))}

          <rect x="35" y="238" width="810" height="136" rx="10" fill="#FFFFFF" stroke="#D6C690" />
          <text x="440" y="264" textAnchor="middle" fill="#8A6212" fontSize="14" fontWeight="700">
            Resuscitation &amp; Refractory PPH Escalation Ladder
          </text>
          <text x="55" y="292" fill="#1E293B" fontSize="12">1. Call for Help + Two 14G IV cannulae + Group &amp; Crossmatch (4 units RBC) + Foley Catheter (Empty Bladder!)</text>
          <text x="55" y="316" fill="#991B1B" fontSize="12" fontWeight="700">2. Avoid Ergometrine in Hypertension/Preeclampsia! Avoid Carboprost (PGF2α) in Asthma!</text>
          <text x="55" y="340" fill="#065F46" fontSize="12" fontWeight="700">3. Give Tranexamic Acid 1g IV within 3 hrs → Bakri Balloon Tamponade → B-Lynch Suture → Arterial Ligation → Hysterectomy</text>
        </OsceSvgFrame>
      );

    case 'osce_peds_dehydration':
      return (
        <OsceSvgFrame title="Pediatrics OSCE: WHO Dehydration Assessment & Plan A / B / C Fluid Formula">
          <rect x="35" y="75" width="260" height="295" rx="10" fill="#DCFCE7" stroke="#16A34A" strokeWidth="1.5" />
          <text x="165" y="102" textAnchor="middle" fill="#065F46" fontSize="14" fontWeight="700">NO DEHYDRATION (Plan A)</text>
          <text x="50" y="132" fill="#1E293B" fontSize="12">• Alert, normal eyes, drinks normally</text>
          <text x="50" y="156" fill="#1E293B" fontSize="12">• Skin pinch goes back quickly</text>
          <text x="50" y="188" fill="#065F46" fontSize="12" fontWeight="700">Home ORS after each loose stool:</text>
          <text x="50" y="210" fill="#1E293B" fontSize="12">&lt;2y: 50–100 mL | ≥2y: 100–200 mL</text>
          <text x="50" y="242" fill="#065F46" fontSize="12" fontWeight="700">+ Zinc 10–14 days:</text>
          <text x="50" y="264" fill="#1E293B" fontSize="12">&lt;6m: 10 mg/d | ≥6m: 20 mg/d</text>

          <rect x="310" y="75" width="260" height="295" rx="10" fill="#FEF3C7" stroke="#D97706" strokeWidth="1.5" />
          <text x="440" y="102" textAnchor="middle" fill="#92400E" fontSize="14" fontWeight="700">SOME DEHYDRATION (Plan B)</text>
          <text x="325" y="132" fill="#1E293B" fontSize="12">≥2 Signs Present:</text>
          <text x="325" y="154" fill="#1E293B" fontSize="12">• Restless / Irritable</text>
          <text x="325" y="174" fill="#1E293B" fontSize="12">• Sunken eyes</text>
          <text x="325" y="194" fill="#1E293B" fontSize="12">• Drinks eagerly, thirsty</text>
          <text x="325" y="214" fill="#1E293B" fontSize="12">• Skin pinch goes back SLOWLY (&lt;2s)</text>
          <text x="325" y="250" fill="#92400E" fontSize="12" fontWeight="700">ORS 75 mL/kg over 4 hours</text>
          <text x="325" y="274" fill="#374151" fontSize="11">Reassess after 4h &amp; continue feeding</text>

          <rect x="585" y="75" width="260" height="295" rx="10" fill="#FEE2E2" stroke="#DC2626" strokeWidth="2" />
          <text x="715" y="102" textAnchor="middle" fill="#991B1B" fontSize="14" fontWeight="700">SEVERE (Plan C — IV)</text>
          <text x="600" y="132" fill="#1E293B" fontSize="12">≥2 Signs Present:</text>
          <text x="600" y="154" fill="#991B1B" fontSize="12" fontWeight="700">• Lethargic / Unconscious</text>
          <text x="600" y="174" fill="#1E293B" fontSize="12">• Sunken eyes; Unable to drink</text>
          <text x="600" y="194" fill="#991B1B" fontSize="12" fontWeight="700">• Skin pinch VERY SLOW (&gt;2s)</text>
          <text x="600" y="226" fill="#991B1B" fontSize="12" fontWeight="700">IV Ringer Lactate 100 mL/kg:</text>
          <text x="600" y="248" fill="#1E293B" fontSize="11">&lt;12m: 30mL/kg in 1h → 70mL/kg in 5h</text>
          <text x="600" y="268" fill="#1E293B" fontSize="11">≥12m: 30mL/kg in 30m → 70mL/kg in 2.5h</text>
          <text x="600" y="302" fill="#991B1B" fontSize="11" fontWeight="700">⚠ ALWAYS check bedside Glucose!</text>
        </OsceSvgFrame>
      );

    case 'osce_peds_growth_bili':
    default:
      return (
        <OsceSvgFrame title="Pediatrics OSCE: WHO Growth Curves & Neonatal Jaundice Zones">
          <rect x="35" y="75" width="400" height="295" rx="10" fill="#FFFFFF" stroke="#D6C690" />
          <text x="235" y="100" textAnchor="middle" fill="#1E40AF" fontSize="14" fontWeight="700">
            Growth Chart Failure-to-Thrive Patterns
          </text>
          <line x1="80" y1="315" x2="405" y2="315" stroke="#334155" strokeWidth="2" />
          <line x1="80" y1="315" x2="80" y2="120" stroke="#334155" strokeWidth="2" />
          {/* 97th, 50th, 3rd percentile curves */}
          <path d="M 85 280 Q 200 180 390 130" fill="none" stroke="#16A34A" strokeWidth="2.5" strokeDasharray="5 3" />
          <path d="M 85 292 Q 200 215 390 175" fill="none" stroke="#1E40AF" strokeWidth="3" />
          <path d="M 85 304 Q 200 250 390 220" fill="none" stroke="#D97706" strokeWidth="2.5" strokeDasharray="5 3" />
          {/* Drop-off curve */}
          <path d="M 85 292 Q 160 245 230 230 L 385 275" fill="none" stroke="#DC2626" strokeWidth="3.5" />
          <text x="320" y="128" fill="#16A34A" fontSize="10" fontWeight="700">97th</text>
          <text x="345" y="170" fill="#1E40AF" fontSize="10" fontWeight="700">50th</text>
          <text x="345" y="216" fill="#D97706" fontSize="10" fontWeight="700">3rd Centile</text>
          <text x="295" y="294" fill="#DC2626" fontSize="11" fontWeight="700">Crossing ≥2 Major Centiles ↓</text>
          <text x="235" y="346" textAnchor="middle" fill="#374151" fontSize="11">
            Order of Deficit: Weight drops 1st (Malnutrition) → Height (Endocrine) → OFC
          </text>

          <rect x="455" y="75" width="390" height="295" rx="10" fill="#FFFFFF" stroke="#D6C690" />
          <text x="650" y="100" textAnchor="middle" fill="#8A6212" fontSize="14" fontWeight="700">
            Neonatal Jaundice &amp; Iraqi EPI Pearls
          </text>
          <rect x="475" y="118" width="350" height="65" rx="8" fill="#FEE2E2" stroke="#DC2626" />
          <text x="490" y="140" fill="#991B1B" fontSize="12" fontWeight="700">Pathologic Jaundice (&lt;24 hrs = Hemolysis!)</text>
          <text x="490" y="160" fill="#1E293B" fontSize="11">Rh/ABO incompatibility, G6PD, Rise &gt;5 mg/dL/day, Direct &gt;20%</text>

          <rect x="475" y="194" width="350" height="72" rx="8" fill="#EFF6FF" stroke="#93C5FD" />
          <text x="490" y="216" fill="#1E40AF" fontSize="12" fontWeight="700">Treatment Thresholds (Term Healthy Newborn)</text>
          <text x="490" y="236" fill="#1E293B" fontSize="11">• Phototherapy (450 nm blue light): TSB &gt;15–18 mg/dL</text>
          <text x="490" y="254" fill="#1E293B" fontSize="11">• Exchange Transfusion (Kernicterus risk): TSB ≥20–25 mg/dL</text>

          <text x="475" y="295" fill="#065F46" fontSize="12" fontWeight="700">EPI Birth Vaccines: BCG + OPV0 + HepB</text>
          <text x="475" y="317" fill="#5C4B24" fontSize="11">2, 4, 6 Months: Hexa/Penta + OPV + Rota + PCV | 9m: Measles | 15m: MMR</text>
        </OsceSvgFrame>
      );
  }
}
