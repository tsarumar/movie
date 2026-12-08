/* Ten small steps. Suggested learning time totals exactly twenty minutes. */
window.LEARN_STEPS = [
  {id:'purpose',title:'What did you build?',minutes:1,word:'Suggest',visual:'pipeline',
   idea:'Movie Picker helps a person choose a film. Here, “unseen” means not yet rated in this profile. It has two separate jobs: group similar films for browsing, and suggest films for one person.',
   say:'It is a small movie picker. You rate films you know, and it suggests films you have not rated.',
   question:'What is the app’s main purpose?',options:[
    {text:'Suggest an unseen film using a person’s ratings',correct:true,feedback:'Yes. It helps someone choose. It does not stream the film.'},
    {text:'Play Netflix films',feedback:'There is no video player or streaming service. It is a catalogue and recommendation tool.'},
    {text:'Give every person the same best film',feedback:'The suggestions use the selected person’s ratings, so people can receive different orders.'}]
  },
  {id:'data',title:'Separate facts from opinions',minutes:1,word:'Data',visual:null,
   idea:'A film record is a row of facts. A personal rating is someone’s answer. An age certificate such as TV-MA is not a score out of five. Example ratings are a third, separate thing.',
   say:'I selected 15 real film records from a historical Netflix dataset. The 1–5 preference answers are separate from film metadata.',
   question:'The 150 generated example ratings prove…',options:[
    {text:'The demonstration can exercise the software',correct:true,feedback:'Correct. Examples help test the controls; they cannot establish what real people like.'},
    {text:'Fifteen friends actually answered',feedback:'Names and generated numbers do not turn examples into real responses.'},
    {text:'The recommender is accurate for humans',feedback:'Human recommendation quality needs genuine observations and a separate evaluation.'}]
  },
  {id:'features',title:'Turn genres into comparable labels',minutes:2,word:'Features',visual:'features',
   idea:'A genre is a film type, such as comedy. A feature is a detail the calculation can compare. Here, each genre is a feature: present = 1, absent = 0. There are ten genre features in the full catalogue. The calculation uses genres only.',
   say:'I represent each film by its genres. A description or poster is shown on screen, but it does not enter the calculation.',
   question:'If you change only a film’s picture, what happens to its computed group?',options:[
    {text:'Nothing: its genre features have not changed',correct:true,feedback:'Exactly. Genres drive the calculations; pictures are for browsing.'},
    {text:'It moves to a different group',feedback:'The engine never reads image pixels. It only compares genre values.'},
    {text:'It gets a higher recommendation score',feedback:'Image appearance does not affect a score in this implementation.'}]
  },
  {id:'clustering',title:'Group films before anyone rates them',minutes:2,word:'Groups',visual:'clustering',
   idea:'Clustering finds groups of similar items without being given the “correct” group labels. K-means moves films around average centres. Average linkage repeatedly joins the closest groups, using the average distance between their members.',
   say:'Clustering groups similar films. It does not know which films one person likes. The groups are used by the Group browsing filter.',
   question:'Which pair would you expect to be close in genre space?',options:[
    {text:'The Matrix and Inception',correct:true,feedback:'Both share Action & Adventure and Sci-Fi & Fantasy. Their genre vectors are close.'},
    {text:'The Matrix and The Little Prince',feedback:'In this catalogue they share no genre labels. Think about the features, not whether both are good films.'},
    {text:'The Matrix and The Conjuring',feedback:'The source genres of these two films do not overlap. The app does not infer extra genres from a plot.'}]
  },
  {id:'selection',title:'Choose a grouping with evidence',minutes:2,word:'Separation',visual:'silhouette',
   idea:'k means the number of groups. Compare both methods with k = 2, 3, 4 and 5. Silhouette asks: is a film close to its own group and farther from the next group? The highest score here is average linkage with five groups: 0.4743.',
   say:'I selected five average-linkage groups because they had the highest silhouette among the eight tested configurations.',
   question:'Does silhouette 0.4743 mean 47.43% of people liked the suggestions?',options:[
    {text:'No. It measures separation of the genre groups',correct:true,feedback:'Yes. Cluster separation and human recommendation accuracy are different measurements.'},
    {text:'Yes. It is the recommendation success rate',feedback:'No people’s reactions enter silhouette. It uses only distances between genre vectors.'},
    {text:'It means exactly 47 films were grouped correctly',feedback:'The catalogue has 15 films, and there are no known “correct” group labels in this experiment.'}]
  },
  {id:'similarity',title:'Measure how much two films overlap',minutes:2,word:'Similarity',visual:'features',
   idea:'Inception has three genre labels. The Matrix has two, and both are shared. Cosine adjusts overlap for vector lengths: about 0.8165. Jaccard uses shared labels divided by all distinct labels: 2/3, about 0.6667.',
   say:'Similarity compares genre overlap. A larger value means more similar features, not a better movie or a probability of enjoyment.',
   question:'What does the Matrix–Inception cosine value of about 0.8165 mean?',options:[
    {text:'Their genre profiles overlap strongly',correct:true,feedback:'Correct. Cosine says something about the representation we chose: their genres.'},
    {text:'You have an 81.65% chance of enjoying The Matrix',feedback:'This value is not a calibrated probability. It compares two genre vectors.'},
    {text:'The Matrix should receive 4.08 stars',feedback:'The app does not convert similarity into a predicted 1–5 rating.'}]
  },
  {id:'ratings',title:'Turn stars into positive or negative votes',minutes:2,word:'Preference',visual:null,
   idea:'Subtract 3 from each rating: 5 becomes +2, 3 becomes 0, and 1 becomes −2. Similarity to a liked film adds evidence; similarity to a disliked film subtracts it. Finally, exclude every film the person already rated.',
   say:'For each unseen film, I combine genre similarities with positive and negative rating weights. These are preference scores, not predicted stars.',
   question:'If all your ratings are 3, what should the app do?',options:[
    {text:'Ask for a non-neutral rating instead of inventing a preference',correct:true,feedback:'Exactly. Neutral answers give no positive or negative evidence. Those films still count as already rated.'},
    {text:'Treat 3 as missing and recommend the same rated films',feedback:'A neutral rating is an answer. It is not the same as leaving a film unrated.'},
    {text:'Pretend you like every film',feedback:'There is no evidence for that. The app shows a cold-start message.'}]
  },
  {id:'demo',title:'Practise the clicks you will show',minutes:1,word:'Show',visual:null,
   idea:'Show one film, a group filter, then an unseen-film suggestion and its reason. You can use the labelled example profiles to demonstrate. Your teacher can change a rating and see the result change.',
   say:'I will show the film data, the genre groups, a person’s ratings, and the resulting unseen suggestions.',
   question:'Why do rated films disappear from the suggestion list?',options:[
    {text:'The task is to suggest films this person has not rated',correct:true,feedback:'Yes. Even a neutral 3-star film is already rated and is excluded.'},
    {text:'The website deletes their records',feedback:'The catalogue record remains. Only that person’s candidate list excludes it.'},
    {text:'They were placed in a bad cluster',feedback:'Cluster membership does not control the recommendation ranking or the seen-film exclusion.'}]
  },
  {id:'limits',title:'Know the files and the honest limits',minutes:2,word:'Explain',visual:'architecture',
   idea:'HTML is the page structure; CSS is its appearance; JavaScript performs the actions and calculations. Ratings stay in that browser. JSON moves complete profiles; CSV gives rows for analysis. The current human collection is still pending.',
   say:'This is a browser application. I can show that the code works, but generated examples and passing tests do not establish human accuracy.',
   question:'Which improvement would give evidence about human recommendation quality?',options:[
    {text:'Collect real ratings and evaluate on answers withheld from the profile',correct:true,feedback:'Yes. Test on unseen observations. Keep the held-out answer and future answers out of training.'},
    {text:'Generate more example ratings and call them real',feedback:'More generated examples do not create human evidence.'},
    {text:'Use a prettier poster and keep all the same inputs',feedback:'That improves presentation, not evidence about recommendation quality.'}]
  },
  {id:'rehearsal',title:'Answer like the teacher is here',minutes:5,word:'Rehearse',visual:null,
   idea:'First give a short explanation aloud. Then answer six questions before uncovering the answers. Use your own words. Mark a question “revisit” when you needed the answer; that is useful feedback, not a grade.',
   say:'My project groups a small film catalogue and recommends unseen films from a person’s genre preferences. I compared methods, checked the code, and kept example data separate from real responses.'}
];
