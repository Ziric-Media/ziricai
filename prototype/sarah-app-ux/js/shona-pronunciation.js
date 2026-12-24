/**
 * VOX-01 client mirror of services/sarah/personal/psi/shonaPronunciationLexicon.js
 */
(function () {
  const LEXICON = {
    Tatenda: 'Tah-TEN-dah',
    Mavetera: 'Mah-veh-TEH-rah',
    Mnangagwa: 'Mnan-GAG-wah',
    Chiwenga: 'Chee-WEN-gah',
    Ruvimbo: 'Ru-VIM-boh',
    Tawanda: 'Tah-WAN-dah',
    Nyasha: 'Ny-AH-shah',
    Chitungwiza: 'Chi-tung-gwi-ZAH',
    Masvingo: 'Mah-SVING-goh',
    Gweru: 'GWEH-roo',
    Harare: 'Hah-RAH-reh',
    ZANU: 'ZAH-noo',
    POTRAZ: 'Poh-TRAZ',
    ZimPost: 'Zim-POST',
    Mangwanani: 'Mang-gwah-NAH-nee',
    Mhoroi: 'M-HO-roy',
    Ndatenda: 'N-dah-TEN-dah',
    Madondo: 'Mah-DON-doh',
    Ollah: 'OH-lah',
    Chikomba: 'Chi-KOM-bah',
  };

  function applyShonaPronunciationForTts(text) {
    let out = String(text || '');
    if (!out.trim()) return out;
    Object.keys(LEXICON).forEach(function (word) {
      const speak = LEXICON[word];
      const re = new RegExp('\\b' + word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'gi');
      out = out.replace(re, function (m) {
        if (m === m.toUpperCase()) return speak.toUpperCase();
        if (m[0] === m[0].toUpperCase()) return speak.charAt(0).toUpperCase() + speak.slice(1);
        return speak;
      });
    });
    return out;
  }

  window.applyShonaPronunciationForTts = applyShonaPronunciationForTts;
})();