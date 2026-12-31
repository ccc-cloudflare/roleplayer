class Character{constructor(o){Object.assign(this,o);} get voiceName(){return localStorage.getItem("roleplayer-voice-"+this.id)||this.voice;} }
class Story{constructor(id,cast){this.id=id;this.cast=cast;} }
window.Character=Character;window.Story=Story;
