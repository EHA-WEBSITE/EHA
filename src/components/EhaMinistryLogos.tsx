import React from 'react';

interface EmblemProps {
  id: string;
  className?: string;
}

export function EhaInstitutionEmblem({id, className = 'h-7 w-7'}: EmblemProps) {
  switch (id) {
    // الديوان الملكي: تاج ملكي ناصع محاط بإكليل غار
    case 'royal-court':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <circle cx="24" cy="24" r="21" stroke="currentColor" strokeWidth="1.8" strokeOpacity="0.35" />
          <path d="M10 30L8 16L17 22L24 11L31 22L40 16L38 30H10Z" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" fill="currentColor" fillOpacity="0.14" />
          <rect x="10" y="33" width="28" height="3.5" rx="1.75" fill="currentColor" />
          <circle cx="24" cy="8.5" r="2" fill="currentColor" />
          <circle cx="8" cy="14" r="1.6" fill="currentColor" />
          <circle cx="40" cy="14" r="1.6" fill="currentColor" />
        </svg>
      );

    // مجلس الوزراء: قبة صرح الدولة والأعمدة التنفيذية والميزان
    case 'cabinet':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <circle cx="24" cy="24" r="21" stroke="currentColor" strokeWidth="1.8" strokeOpacity="0.3" />
          <path d="M24 8L24 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <path d="M13 21C13 15 18 11.5 24 11.5C30 11.5 35 15 35 21H13Z" stroke="currentColor" strokeWidth="2" fill="currentColor" fillOpacity="0.14" />
          <line x1="10" y1="21.5" x2="38" y2="21.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <path d="M15 21.5V34M21 21.5V34M27 21.5V34M33 21.5V34" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          <rect x="9" y="34.5" width="30" height="3.5" rx="1.5" fill="currentColor" />
        </svg>
      );

    // مجلس الشورى: قاعة دائرية ومنبر الحوار وميزان التشريع
    case 'shura-council':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <circle cx="24" cy="24" r="21" stroke="currentColor" strokeWidth="1.8" strokeOpacity="0.3" />
          <path d="M24 10V31M14 16H34" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <path d="M14 16L10.5 24H17.5L14 16Z" stroke="currentColor" strokeWidth="1.7" fill="currentColor" fillOpacity="0.14" />
          <path d="M34 16L30.5 24H37.5L34 16Z" stroke="currentColor" strokeWidth="1.7" fill="currentColor" fillOpacity="0.14" />
          <path d="M12 35C15 32 19 30.5 24 30.5C29 30.5 33 32 36 35" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="24" cy="10" r="2" fill="currentColor" />
        </svg>
      );

    // 01 وزارة الامور العامة: أربعة أيادٍ متعاضدة / شبكة خدمة مدنية موحدة
    case 'public-affairs':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <circle cx="24" cy="24" r="20" stroke="currentColor" strokeWidth="1.8" strokeOpacity="0.3" />
          <circle cx="24" cy="14.5" r="3.5" stroke="currentColor" strokeWidth="2" fill="currentColor" fillOpacity="0.14" />
          <circle cx="14.5" cy="24.5" r="3.2" stroke="currentColor" strokeWidth="2" fill="currentColor" fillOpacity="0.14" />
          <circle cx="33.5" cy="24.5" r="3.2" stroke="currentColor" strokeWidth="2" fill="currentColor" fillOpacity="0.14" />
          <path d="M17.5 29C17.5 24.8 20.4 22 24 22C27.6 22 30.5 24.8 30.5 29V35H17.5V29Z" stroke="currentColor" strokeWidth="2" fill="currentColor" fillOpacity="0.12" />
          <path d="M9.5 35C9.5 31.8 11.7 29.5 14.5 29.5M38.5 35C38.5 31.8 36.3 29.5 33.5 29.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );

    // 02 وزارة الصحة والبيئة: عصا الطب والثعبان + ورقة شجر بيئية خضراء
    case 'health-env':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <circle cx="24" cy="24" r="20" stroke="currentColor" strokeWidth="1.8" strokeOpacity="0.3" />
          <path d="M24 10V38" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" />
          <path d="M18 16C18 13.5 21 12.5 24 14.5C27 16.5 29.5 18 27 21C24.5 24 19.5 23.5 20.5 27C21.5 30 27 30 26 33.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <path d="M35 12C35 12 37.5 19.5 32 23.5C30 24.8 28 24.5 27.5 23C27 21 30.5 15.5 35 12Z" stroke="currentColor" strokeWidth="1.8" fill="currentColor" fillOpacity="0.2" />
          <circle cx="24" cy="10" r="2.2" fill="currentColor" />
        </svg>
      );

    // 03 وزارة التربية والتعليم: كتاب مفتوح وقلم وتاج العلم
    case 'education':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <circle cx="24" cy="24" r="20" stroke="currentColor" strokeWidth="1.8" strokeOpacity="0.3" />
          <path d="M24 17V36" stroke="currentColor" strokeWidth="2" />
          <path d="M24 17C19.5 15 13.5 15.5 10 17.5V34.5C13.5 32.5 19.5 32.5 24 35.5C28.5 32.5 34.5 32.5 38 34.5V17.5C34.5 15.5 28.5 15 24 17Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" fill="currentColor" fillOpacity="0.12" />
          <path d="M24 9L25.5 12.5L29 13L26.2 15.2L27 18.5L24 16.7L21 18.5L21.8 15.2L19 13L22.5 12.5L24 9Z" fill="currentColor" />
        </svg>
      );

    // 04 وزارة التعليم العالي والبحث العلمي: قبعة التخرج + مدار الذرة البحثية
    case 'higher-ed':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <circle cx="24" cy="24" r="20" stroke="currentColor" strokeWidth="1.8" strokeOpacity="0.3" />
          <path d="M24 11L9 18L24 25L39 18L24 11Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" fill="currentColor" fillOpacity="0.16" />
          <path d="M15 21.5V29C15 32 19 34 24 34C29 34 33 32 33 29V21.5" stroke="currentColor" strokeWidth="2" />
          <path d="M39 18V27" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <ellipse cx="24" cy="36.5" rx="9" ry="2.6" stroke="currentColor" strokeWidth="1.5" strokeDasharray="3 2" />
        </svg>
      );

    // 05 وزارة النقل والمواصلات: جناحا السرعة وعجلة الطريق والمسار البحري/الجوي
    case 'transport':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <circle cx="24" cy="24" r="20" stroke="currentColor" strokeWidth="1.8" strokeOpacity="0.3" />
          <circle cx="24" cy="25" r="7" stroke="currentColor" strokeWidth="2" fill="currentColor" fillOpacity="0.14" />
          <circle cx="24" cy="25" r="2.2" fill="currentColor" />
          <path d="M8 17H18L15 21H9M40 17H30L33 21H39" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M24 9V15M13 36L19 31M35 36L29 31" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );

    // 06 وزارة الدفاع والاستخبارات: درع حصين يتوسطه سيفان متقاطعان وعين اليقظة
    case 'defense-intel':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <path d="M24 8L38 13.5V24.5C38 33 32 38.5 24 41.5C16 38.5 10 33 10 24.5V13.5L24 8Z" stroke="currentColor" strokeWidth="2.1" fill="currentColor" fillOpacity="0.14" />
          <path d="M17 17L31 31M31 17L17 31" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="24" cy="24" r="3.2" fill="currentColor" />
        </svg>
      );

    // 07 وزارة الداخلية: نجمة الأمن الداخلي الثمانية والدرع
    case 'interior':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <circle cx="24" cy="24" r="20" stroke="currentColor" strokeWidth="1.8" strokeOpacity="0.3" />
          <path d="M24 9L27.8 17.2L36.8 18.2L30.1 24.5L31.9 33.4L24 29L16.1 33.4L17.9 24.5L11.2 18.2L20.2 17.2L24 9Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" fill="currentColor" fillOpacity="0.16" />
          <circle cx="24" cy="23" r="3.5" stroke="currentColor" strokeWidth="1.8" />
        </svg>
      );

    // 08 وزارة الشؤون الدينية: قبة ومئذنة وهلال ونجمة ثمانية
    case 'religious-affairs':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <circle cx="24" cy="24" r="20" stroke="currentColor" strokeWidth="1.8" strokeOpacity="0.3" />
          <path d="M25.5 9.5C22.2 10.2 20 13 20 16C20 19.3 22.7 22 26 22C27.8 22 29.4 21.1 30.5 19.7C28.2 20.2 25.8 18.8 25.1 16.5C24.4 14.1 25.6 11.4 27.6 10.1C26.9 9.7 26.2 9.5 25.5 9.5Z" fill="currentColor" />
          <path d="M13 35V28C13 23.5 18 20.5 24 20.5C30 20.5 35 23.5 35 28V35H13Z" stroke="currentColor" strokeWidth="2" fill="currentColor" fillOpacity="0.14" />
          <path d="M10 35H38" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );

    // 09 وزارة الاعلام والاتصالات: برج بث وأمواج إعلامية متحدة المركز
    case 'media-comms':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <circle cx="24" cy="24" r="20" stroke="currentColor" strokeWidth="1.8" strokeOpacity="0.3" />
          <circle cx="24" cy="20" r="3" fill="currentColor" />
          <path d="M24 23L17 37H31L24 23Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" fill="currentColor" fillOpacity="0.14" />
          <path d="M17.5 14C14.5 17 14.5 23 17.5 26M30.5 14C33.5 17 33.5 23 30.5 26" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <path d="M13 10.5C8.5 15.5 8.5 24.5 13 29.5M35 10.5C39.5 15.5 39.5 24.5 35 29.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );

    // 10 وزارة الطوارئ: صليب الإنقاذ وصفارة الاستجابة السريعة
    case 'emergency':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <path d="M24 7L40 36H8L24 7Z" stroke="currentColor" strokeWidth="2.1" strokeLinejoin="round" fill="currentColor" fillOpacity="0.14" />
          <path d="M24 17V27" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
          <circle cx="24" cy="31.5" r="1.7" fill="currentColor" />
        </svg>
      );

    // 11 وزارة المالية: خزانة أعمدة وميزان العملة والسبائك
    case 'finance':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <circle cx="24" cy="24" r="20" stroke="currentColor" strokeWidth="1.8" strokeOpacity="0.3" />
          <rect x="13" y="13" width="22" height="22" rx="4" stroke="currentColor" strokeWidth="2" fill="currentColor" fillOpacity="0.12" />
          <path d="M24 16V32M27.5 19.5C27.5 17.8 25.9 17 24 17C22 17 20.5 18 20.5 19.5C20.5 21 22 22 24 22.5C26 23 27.5 24 27.5 25.8C27.5 27.5 26 28.5 24 28.5C22 28.5 20.5 27.5 20.5 26" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );

    // 12 وزارة الخارجية: الكرة الأرضية وخطوط الدبلوماسية وغصنا السلام
    case 'foreign-affairs':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <circle cx="24" cy="24" r="15" stroke="currentColor" strokeWidth="2" fill="currentColor" fillOpacity="0.12" />
          <ellipse cx="24" cy="24" rx="7" ry="15" stroke="currentColor" strokeWidth="1.7" />
          <line x1="9" y1="24" x2="39" y2="24" stroke="currentColor" strokeWidth="1.7" />
          <path d="M12 16.5H36M12 31.5H36" stroke="currentColor" strokeWidth="1.4" />
        </svg>
      );

    // 13 وزارة الطاقة: شعلة كهربائية وطاقة متجددة متوهجة
    case 'energy':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <circle cx="24" cy="24" r="20" stroke="currentColor" strokeWidth="1.8" strokeOpacity="0.3" />
          <path d="M26 9L14 26H24L22 39L34 22H24L26 9Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" fill="currentColor" fillOpacity="0.2" />
        </svg>
      );

    // 14 وزارة الشباب والرياضة: الشعلة الأولمبية والكأس
    case 'youth-sports':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <circle cx="24" cy="24" r="20" stroke="currentColor" strokeWidth="1.8" strokeOpacity="0.3" />
          <path d="M16 13H32V21C32 25.5 28.5 29 24 29C19.5 29 16 25.5 16 21V13Z" stroke="currentColor" strokeWidth="2" fill="currentColor" fillOpacity="0.15" />
          <path d="M16 15H11C11 19.5 13 22 16 22M32 15H37C37 19.5 35 22 32 22" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
          <path d="M24 29V35M18 35H30" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );

    // 15 وزارة الخدمات: بنية تحتية منظمة ومفاتيح الإنجاز البلدي
    case 'services':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <circle cx="24" cy="24" r="20" stroke="currentColor" strokeWidth="1.8" strokeOpacity="0.3" />
          <path d="M13 35V20L24 12L35 20V35H13Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" fill="currentColor" fillOpacity="0.14" />
          <path d="M20 35V26H28V35" stroke="currentColor" strokeWidth="2" />
          <circle cx="24" cy="20" r="2" fill="currentColor" />
        </svg>
      );

    // 16 وزارة الصناعة: ترسان صناعيان ومدخنة الإنتاج الوطني
    case 'industry':
    default:
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <circle cx="24" cy="24" r="20" stroke="currentColor" strokeWidth="1.8" strokeOpacity="0.3" />
          <circle cx="24" cy="24" r="5" stroke="currentColor" strokeWidth="2.2" fill="currentColor" fillOpacity="0.15" />
          <path
            d="M24 11V15M24 33V37M11 24H15M33 24H37M14.8 14.8L17.6 17.6M30.4 30.4L33.2 33.2M33.2 14.8L30.4 17.6M17.6 30.4L14.8 33.2"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
        </svg>
      );
  }
}
