/* Everything the guest reads. Change this file and the whole card follows.
   (Big English words also need studio/letters.py run once, so they get the Nistha letters.) */
window.DETAILS = {
  groom: {
    en: 'Madhup', hi: 'मधुप', takri: '\u{116A2}\u{1169C}\u{116B0}\u{1169E}',
    of: 'Son of', parents: ['Sh. Kishorilal Arora', 'Smt. Kamlesh Arora']
  },
  bride: {
    en: 'Tamanna', hi: 'तमन्ना', takri: '\u{11699}\u{116A2}\u{1169D}\u{116B6}\u{1169D}\u{116AD}',
    of: 'Daughter of', parents: ['late Sh. Onkar Nath Sood', 'late Smt. Sujata Sood']
  },
  knock: 'Please knock',
  idle: 'Scroll Kijiye',         // shown with the hand when nobody has touched the card for 3 seconds
  dateLine: '27 January 2027, Palampur',
  cue: { touch: 'Swipe up, follow the thread', mouse: 'Scroll and follow the thread' },

  invite: { hi: 'पहाड़ों ने बुलाया है', text: 'The Arora and Sood families invite you to a wedding in the hills.' },

  venue: {
    en: 'Palampur', hi: 'पालमपुर', text: 'Tea gardens, the Dhauladhar and all of us, waiting for you.',
    name: 'Villa Camellia', kind: 'A Tea Estate Hotel',
    address: 'Palampur Rd, near Tea Board of India, Palampur, Tanda, Himachal Pradesh 176061',
    map: 'https://www.google.com/maps/search/?api=1&query=Villa+Camellia+A+Tea+Estate+Hotel+Palampur+Himachal+Pradesh+176061'
  },

  events: {
    sangeet: { en: 'Sangeet', hi: 'संगीत और शगुन', day: 'Tuesday, 26 January 2027', time: '5:00 pm', where: 'Villa Camellia', text: 'An evening of shagun and song.\nLeave knowing the naati.', hint: 'Tap the dhol' },
    haldi: { en: 'Haldi', hi: 'हल्दी', day: 'Wednesday, 27 January 2027', time: '9:00 am', where: 'Villa Camellia', text: 'Wear yellow, and nothing you love too much.', hint: 'Tap to leave your handprint' },
    baraat: { en: 'Baraat', hi: 'बारात', day: 'Wednesday, 27 January 2027', time: '4:00 pm', where: 'Villa Camellia', text: 'Follow the dhol and the narsingha.', hint: 'Scroll to walk with them' }
  },

  pheras: {
    en: 'Phere', hi: 'सात फेरे', text: 'After the baraat, seven rounds of the fire.',
    vows: [['पहला फेरा', 'to share every meal'], ['दूसरा फेरा', 'to be each other’s strength'], ['तीसरा फेरा', 'to build a home'], ['चौथा फेरा', 'to keep each other laughing'], ['पाँचवाँ फेरा', 'to care for the family'], ['छठा फेरा', 'to walk through every season'], ['सातवाँ फेरा', 'to stay friends for life']]
  },

  reception: {
    en: 'Reception', hi: 'प्रीतिभोज', day: 'Friday, 29 January 2027', time: '7:00 pm',
    name: 'K.K. Farms', address: 'Near Railway Crossing, Kalka, Pinjore, Haryana 133302',
    map: 'https://www.google.com/maps/search/?api=1&query=K.K.+Farms+Railway+Crossing+Kalka+Pinjore+Haryana+133302'
  },

  close: {
    hi: 'आइएगा ज़रूर',
    count: [['2027-01-27T16:00:00+05:30', 'until the baraat'], ['2027-01-29T19:00:00+05:30', 'until the reception']], after: 'Thank you for celebrating with us.',
    hint: 'Tap the sky to send up a lamp',
    rsvp: 'Tell us you’re coming', message: 'We are coming to the wedding of Madhup and Tamanna!',
    phone: ''            // WhatsApp number with country code, digits only. The button appears once this is filled in.
  }
};
