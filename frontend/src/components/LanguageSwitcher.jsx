import React from 'react';
import { useTranslation } from 'react-i18next';
import './LanguageSwitcher.css';

const LanguageSwitcher = () => {
  const { i18n } = useTranslation();

  const toggleLanguage = () => {
    const newLanguage = i18n.language === 'en' ? 'th' : 'en';
    i18n.changeLanguage(newLanguage);
  };

  return (
    <button 
      className="language-switcher"
      onClick={toggleLanguage}
      title={i18n.language === 'en' ? 'Switch to Thai' : 'Switch to English'}
    >
      {i18n.language === 'en' ? '🇹🇭 ไทย' : '🇬🇧 English'}
    </button>
  );
};

export default LanguageSwitcher;
