// What everybody says, and when. One of them can be about its business, looking, sure it has seen you, after you, hurt, or standing
// right beside you not quite certain you are there; each of those has its own lines and its own way of saying them. *word leans on it.
export const LINES = {
  barker: { idle: ['roll up. roll *up!', '*everybody wins!', 'who wants a *prize?', 'step right *up!', 'it is only the *start of the season!'], spot: ['there is my *winner!', 'you! in the *front!'], hunt: ['don\'t *run from a prize!', 'come *back!', 'it is your *turn!', 'step right *up!'], lost: ['where *are you?', 'don\'t be *shy.', 'somebody is *hiding.'], stun: ['no *refunds!', 'good *shot!'], near: ['i know you are *in there.', 'come out and *play.'] },
  housekeeper: { idle: ['*housekeeping.', 'fresh *towels.', 'turn *down service.', 'do you need *anything?'], seek: ['who is *there?', 'i *heard that.', 'is somebody in the *room?', '*hello?'], spot: ['*there you are.', 'you are not a *guest.'], hunt: ['let me *in.', 'hold *still.', 'it is only *housekeeping.'], lost: ['i will come back *later.', 'so *quiet.'], near: ['i can hear you *breathing.', 'do not *disturb.'] },
  diver: { idle: ['it is so *cold.', 'who left the *light on?', 'down, and down, and *down.'], seek: ['i see your *light.', 'turn it *down.', 'is that the *sun?'], spot: ['*there. there.', 'give me the *light.'], hunt: ['give it to *me.', 'come *down with me.', 'too *bright.'], lost: ['*gone.', 'dark *again.'], near: ['hold your *breath.', 'don\'t *move.'] },
  monger: { idle: ['who is *next?', 'fresh *today.', 'cut to *order.', 'how much do you *weigh?', 'it is *all fresh.', 'number *ten.'], spot: ['*next!', 'number ~*ten.'], hunt: ['stand on the *scale.', 'hold *still.', 'a little off the *top.', 'don\'t *bruise it.'], lost: ['i have lost *count.', 'now where *was i?'], stun: ['that comes off the *price.'], pin: ['get it *off me.', 'my *scale. my *scale!'], near: ['i can *smell you.', 'light. *very light.'] },
  inspector: { idle: ['tickets, *please.', 'mind the *gap.', 'i *never forget a ticket.', 'no *standing.', 'last *stop.'], spot: ['tickets, *please.', '*you. ticket.'], hunt: ['where is your *ticket?', '*sit down.', 'no *running on the train.', 'this ticket has been *used.', 'you are in the wrong *seat.'], lost: ['i will be *back.', '*always on time.'], stun: ['there is a *fine for that.'], near: ['somebody here has not *paid.', 'good *evening.', 'your coat is *wet.'] },
  actor: { idle: ['*places, please.', 'do you know your *lines?', 'ladies and *gentlemen.', 'take a *bow.'], seek: ['who is out *there?', 'you missed your *cue.', 'come *out. come *out.', 'where is my *audience?'], spot: ['*there is my audience!', 'from the *top.'], hunt: ['the show must go *on!', '*look at me!', 'don\'t you *dare leave!', 'it is *your turn!'], lost: ['nobody *ever stays.', 'an *empty house.'], stun: ['not the *face.'], pin: ['i was so *good in this.', 'is it *over?', 'one *more song.'], near: ['i can hear you not *clapping.', 'you are in my *light.'] },
  host: {}, // he can't. There is a light bulb in the way
  nobody: {}, // no mouth
  // the crowds: one line each as they come for you
  prize: { idle: ['*play with me.', '*everybody wins!', 'don\'t *go.', 'hee hee *hee.', 'you are *my prize.', 'i like your *heart.'] },
  crew: { idle: ['cold *hands.', 'it is so *cold.', 'next, *please.', 'your coat is *ready.', 'come to *work.', 'don\'t *count us.', 'you are so *warm.'] },
  folk: { idle: ['is this seat *taken?', 'is it *my stop?', 'have you been *punched?', 'when do we get *there?', 'please sit *down.', 'he is *coming.', 'i can see right *through you.'] },
  dancer: { idle: ['one, two, *three.', '*again.', 'we have been dancing for so *long.', 'don\'t look *away.', 'my *feet. my *feet.'] },
  dummy: { idle: ['how do i *look?', 'please do not *touch.', 'stay *still.', '*you are next.', 'nice *skin.'] },
  watcher: { idle: ['*look at me.', '*behind you.', 'i *see you.', 'don\'t turn *around.', 'don\'t *blink.'] }, house: { idle: ['*hello?', 'who is in the *house?', '*listen.', '*behind you.'] },
};
// and what they do instead, nearly every time: a noise, out of a throat made for it in cries.js
export const NOISES = {
  barker: { idle: ['laughlow', 'growl'], spot: ['scr_barker'], hunt: ['scr_barker', 'scr_barker', 'growl'], lost: ['growl'], stun: ['hurt'], near: ['laughlow', 'croak'] }, housekeeper: { idle: ['hum', 'croak'], seek: ['inhale', 'croak'], spot: ['scr_housekeeper'], hunt: ['scr_housekeeper', 'scr_housekeeper', 'croak'], lost: ['croak', 'growl'], near: ['croak', 'inhale', 'breathnear'] },
  diver: { idle: ['gurgle', 'growl'], seek: ['gurgle', 'inhale'], spot: ['scr_diver'], hunt: ['scr_diver', 'gurgle'], lost: ['growl'], near: ['gurgle', 'breathnear'] }, monger: { idle: ['chew', 'growl'], spot: ['scr_monger'], hunt: ['scr_monger', 'scr_monger', 'growl'], lost: ['growl'], stun: ['hurt'], pin: ['scr_monger', 'hurt'], near: ['chew', 'growl'] },
  inspector: { idle: ['teeth', 'croak'], spot: ['scr_inspector'], hunt: ['scr_inspector', 'scr_inspector', 'teeth'], lost: ['growl'], stun: ['hurt', 'scr_inspector'], near: ['teeth', 'breathnear'] }, actor: { idle: ['laughlow', 'whimper'], seek: ['inhale', 'laughlow'], spot: ['scr_actor'], hunt: ['scr_actor', 'scr_actor', 'laughlow'], lost: ['whimper', 'growl'], stun: ['hurt'], pin: ['scr_actor', 'whimper'], near: ['laughlow', 'breathnear'] },
  nobody: { idle: ['bones', 'croak'], seek: ['inhale', 'bones'], spot: ['scr_nobody'], hunt: ['croak', 'bones', 'scr_nobody'], lost: ['croak', 'inhale'], near: ['breathnear', 'bones'] },
  host: { idle: ['hum', 'teeth'], seek: ['inhale', 'croak'], spot: ['scr_host'], hunt: ['scr_host', 'scr_host', 'croak'], lost: ['whimper', 'croak'], near: ['teeth', 'inhale'] },
};
// how often it is words after all. Never when it is angry
const WORDS = { idle: 0.1, seek: 0.08, near: 0.04, lost: 0.1, bow: 0.3 };
// who is in charge of each level, and which of his moods each state is
const BOSS = { 3: ['housekeeper', 1.75], 5: ['diver', 1.7], 6: ['barker', 2.9], 7: ['monger', 2.4], 8: ['inspector', 2.2], 9: ['actor', 2.3], 9.5: ['host', 2], 10: ['nobody', 1.4] };
const STATE = { hunt: 'hunt', blind: 'hunt', chop: 'hunt', punch: 'hunt', strike: 'hunt', stun: 'stun', pin: 'pin', pinned: 'pin', bow: 'bow', listen: 'seek', look: 'seek', search: 'seek', notice: 'seek', seek: 'seek', check: 'near' }, MUTE = new Set(['off', 'cut', 'case', 'lamp', 'dim']), GAP = { idle: [8, 9], seek: [5, 5], hunt: [4, 3], near: [6, 5], pin: [4, 3], stun: [99, 0], bow: [99, 0] }, HOW = { hunt: 'hunt', spot: 'hunt', stun: 'hunt', near: 'near', lost: 'lost' };

export class Banter {
  constructor(audio) { this.A = audio; this.reset(); }
  reset() { this.was = null; this.next = 6; this.no = 0; }
  update(dt, no, level, player, live) {
    if (no !== this.no) { this.reset(); this.no = no; } const W = BOSS[no], ai = level && level.ai; if (!W || !ai || !live) return; const B = ai.B || ai, who = W[0]; if (MUTE.has(B.state) || !B.pos) { this.was = null; return; }
    let m = STATE[B.state] || 'idle'; if (no === 8 && B.state === 'look') m = 'idle'; const d = Math.hypot(B.pos.x - player.pos.x, B.pos.z - player.pos.z), hid = player.seat || player.crouch > 0.5; if (d < 3.4 && (m === 'seek' || (m === 'idle' && hid))) m = 'near';
    const L = LINES[who], was = this.was; this.next -= dt; let kind = null; if (was && was !== m) { if (m === 'hunt' && was !== 'stun') kind = 'spot'; else if (was === 'hunt' && m !== 'stun' && m !== 'bow' && m !== 'pin') kind = 'lost'; else if (m === 'stun' || m === 'pin') kind = m; else if (m === 'near' || (m === 'seek' && Math.random() < 0.6)) kind = m; } this.was = m; if (!kind && this.next <= 0) kind = m; if (!kind) return;
    const [a, b] = GAP[m]; this.next = a + Math.random() * b; if (d > 48) return; const loud = kind === 'near' ? 0.85 : kind === 'idle' || kind === 'lost' ? 1.1 : 1.65, up = W[1], at = () => ({ x: B.pos.x, y: (level.groundOf ? level.groundOf(B.pos) : 0) + up, z: B.pos.z }), cry = NOISES[who][kind] || NOISES[who].idle, now = kind === 'spot' || kind === 'stun' || kind === 'pin';
    if (!L[kind] || Math.random() > (WORDS[kind] || 0)) { this.A.howl(who, cry[Math.floor(Math.random() * cry.length)], at, { gain: loud, ref: kind === 'near' ? 2 : kind === 'hunt' || now ? 7 : 5, rev: kind === 'near' ? 0.25 : 0.8, cut: now }); return; }
    this.A.mutter(who, at, { when: kind, mood: HOW[kind], gain: loud, ref: kind === 'near' ? 1.8 : 5, rev: kind === 'near' ? 0.25 : 0.7 });
  }
}
