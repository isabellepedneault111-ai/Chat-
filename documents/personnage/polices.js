// Polices Montserrat intégrées aux documents Word (elles s'affichent même si elles ne sont pas installées)
const fs = require('fs'), path = require('path');
const f = n => fs.readFileSync(path.join(__dirname, 'polices', `sub-${n}.ttf`));
module.exports = {
  CORPS: 'Montserrat', DEMI: 'Montserrat SemiBold', TITRE: 'Montserrat ExtraBold',
  fonts: [{ name: 'Montserrat', data: f('Regular') }, { name: 'Montserrat SemiBold', data: f('SemiBold') }, { name: 'Montserrat ExtraBold', data: f('ExtraBold') }],
};
