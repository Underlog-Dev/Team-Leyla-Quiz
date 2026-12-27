/* Did You Know? - artwork registry. Loaded before app.js so the streamer capture box can reuse the same art loader as the other games.
   dyk-story-tall.jpg = the story frame recoloured to the Game Night purple (made from the existing Mad Libs frame - no new image needed).
   dyk-story.jpg      = wide version, used behind the box on the streamer page and blurred behind the reader on desktop.
   dyk-chick.jpg      = the glasses-and-lightbulb chick, cropped from the existing General Knowledge artwork. */
window.ML_ART = window.ML_ART || {};
window.ML_ART.dykhome = { wide: 'dyk-story.jpg', tall: 'dyk-story-tall.jpg' };
window.ML_ART.dykread = { wide: 'dyk-story.jpg', tall: 'dyk-story-tall.jpg' };
window.DYK_ART = { chick: 'dyk-chick.jpg', wide: 'dyk-story.jpg', tall: 'dyk-story-tall.jpg' };
