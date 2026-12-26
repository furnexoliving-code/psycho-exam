/**
 * The words a paper of an exam other than ALP starts with (Station Master,
 * Section Controller, Metro): the instruction text of each of its tests, and the
 * general instructions of the exam.
 *
 * The text is the hall's own, word for word and in the hall's own order. A
 * new paper is given the text of its test in the form every paper keeps
 * its instructions in (paragraphs with an English and a Hindi side), so
 * the owner can change it afterwards in the instructions editor like any
 * other paper's. The instruction screen of a hall paper prints the
 * paragraphs in their order, in one column: the English side, then the
 * Hindi side.
 *
 * The hall does not print every paragraph in both languages. It opens
 * with a block in one language and then the same block in the other, and
 * from the first example on the two languages take turns round each
 * drawing. So there are two kinds of paragraph here:
 *
 *     both(en, hi)   the English and, under it, the Hindi that goes with it
 *     one(text)      a paragraph in one language: the SAME text on both sides
 *
 * A paragraph in one language holds its text on both sides because the
 * editor refuses a line whose English side is empty and copies an English
 * side into an empty Hindi side. The screen prints such a paragraph once.
 * The editor keeps one paragraph per line and parts the two sides with a
 * bar, so no paragraph here holds a bar or a line break.
 *
 * Some paragraphs carry a small mark, which the screen answers (see
 * lib/hall/inserts.ts):
 *
 *     # Test Instructions:        a heading, printed bold without the mark
 *     ! The number of ...         the opening note, printed bold italic
 *     {draw:example1}             the portal draws a worked example here
 *     {draw:table1}               Test 4: Table 1 of the paper, with its notes
 *     {picture: what goes here}   a place for a picture the owner uploads
 *
 * The hall's sentences name the number of questions and the minutes of its
 * own sample paper ("consisting of 2 questions"). Here those numbers are
 * marks, which the instruction screen fills from the paper each time it
 * draws (fillInstruction in lib/hall/paper.ts):
 *
 *     {questions}  the number of questions of the paper
 *     {minutes}    the minutes of the test
 *     {maps}       Test 3: the number of maps (Memory Test: of parts)
 *     {perMap}     Test 3: the questions on each map
 *     {studyMin} {answerMin} {gapMin}   Memory Test: the minutes of a Memory Screen, of a Test Screen, of the interval
 *
 * The screen itself prints the title of the test, the number of questions
 * and the time limit above the text, from the paper. They are not repeated
 * here.
 *
 * Relative imports only, and no server code: the test script compiles this
 * file with plain tsc.
 */

import type { Bilingual, InstructionBlock } from "../wt/types";

/** A paragraph in both languages: the English, and under it the Hindi that goes with it. */
function both(en: string, hi: string): InstructionBlock {
  return { en, hi };
}

/** A paragraph in one language, or a line that is only a mark: the same text on both sides, printed once. */
function one(text: string): InstructionBlock {
  return { en: text, hi: text };
}

/** The note the hall prints in bold italics at the top of the instruction screen of every test. */
const WILL_VARY: InstructionBlock = both(
  "! The number of questions and time limit of each test will vary in the actual test.",
  "! प्रत्येक परीक्षण में प्रश्नों की संख्या तथा समय सीमा वास्तविक परीक्षण के समय अलग होगी ।",
);

/** The heading over the Hindi block of every test. */
const HINDI_HEADING: InstructionBlock = one("# परीक्षण निर्देश:");

/**
 * Test 1, the Intelligence Test. The two example strips are drawings of
 * the portal's own that fit the hall's sentences: in the first the V of
 * figure 2 is upside down, in the second the two circles of figure 4 do
 * not touch.
 */
const INTELLIGENCE: readonly InstructionBlock[] = [
  WILL_VARY,
  one("# Test Instructions:"),
  one(
    "This is a test of intelligence consisting of {questions} questions. Each question consists of five figures, four of which are similar in a certain way whereas one is different from others. Your task is to find out which figure out of these five figures is different. Give answer by clicking on the appropriate answer option through the mouse.",
  ),
  one("The time limit for the test is {minutes} minute(s)."),
  HINDI_HEADING,
  one(
    "यह एक बुद्धि परीक्षण है जिसमें {questions} प्रश्न हैं, प्रत्येक प्रश्न में पांच आकृतियां हैं, जिनमें से चार आकृतियों में कुछ समानताएं हैं तथा एक आकृति इनमें से भिन्न है । आपको बताना है कि इन पांचों आकृतियों में से कौन सी एक आकृति अलग है।",
  ),
  one("अपना उत्तर माऊस की सहायता से उपयुक्त विकल्प पर क्लिक करके दें ।"),
  one("इस परीक्षण हेतु समय सीमा {minutes} मिनट है ।"),
  both("Look at the examples given below:", "नीचे दिये गये उदाहरणों को देखें:"),
  one("{draw:example1}"),
  both(
    "In the above example figures 1, 3, 4 and 5 are similar where as figure 2 is different as it has inverted ‘V’. Therefore answer will be 2. You have to click on answer option 2 to give your answer. In the main test you have to answer similarly.",
    "ऊपर दिये गये उदाहरण में आकृति 2 अन्य आकृतियों 1, 3, 4 और 5 से भिन्न है, क्योंकि इसमें V उल्टा दर्शाया गया है। अतः उपरोक्त उदाहरण का सही उत्तर विकल्प 2 है।",
  ),
  one("अपना उत्तर माऊस की सहायता से विकल्प 2 का चयन करके दर्शाना है और मुख्य परीक्षण में भी इसी प्रकार प्रश्नों के उत्तर देने हैं।"),
  both("Look at the second example:", "अब दूसरा उदाहरण देखें:"),
  one("{draw:example2}"),
  both(
    "In the above example figures 1, 2, 3 and 5 are similar as in all these figures both circles touch each other at some point where as figure 4 is different as both the circles in the figure don’t touch each other. Therefore answer will be 4. You have to click on answer option 4 to give your answer.",
    "ऊपर दिये गये उदाहरण में आकृति 1, 2, 3 और 5 एक समान है क्योंकि इन सभी आकृतियों में दोनों गोले एक दूसरे को कहीं न कहीं स्पर्श करते हैं, जबकि आकृति 4 में दोनों गोले एक दूसरे को स्पर्श नहीं कर रहे हैं, अतः इस उदाहरण का सही उत्तर विकल्प 4 है।",
  ),
  one("अपना उत्तर माऊस की सहायता से विकल्प 4 का चयन करके दर्शाना है और मुख्य परीक्षण में भी इसी प्रकार प्रश्नो के उत्तर देने हैं।"),
];

/**
 * Test 2, the Selective Attention Test. The two example rows are the
 * hall's own. The portal draws each as a question with the right letter
 * chosen (D, then B), which it works out from the row like any other key.
 */
const ATTENTION: readonly InstructionBlock[] = [
  WILL_VARY,
  one("# Test instructions"),
  one(
    "This is a test of selective attention. There are {questions} questions in this test. Each question consists of a row of digits. Your task is to add odd numbers (1, 3, 5) and indicate which of the 5 options shows the correct sum. While adding, even numbers (2, 4, 6) are to be ignored. The time limit for the test is {minutes} minute(s).",
  ),
  HINDI_HEADING,
  one(
    "यह सेलेक्टिव अटेंशन का परीक्षण है । इस परीक्षण में कुल {questions} प्रश्न हैं प्रत्येक प्रश्न में अंकों की कतार दी गई है। आपको इसमें दी गई विषम संख्याओं (1,3,5) को जोड़कर यह बताना है कि दिये गये पांच विकल्पों में से किस विकल्प का योग सही उत्तर प्रदर्शित करता है। योग करते समय सम संख्याओं (2,4,6) की गिनती नहीं करनी है। इस परीक्षण हेतु समय सीमा {minutes} मिनट है ।",
  ),
  both("Look at the examples given below:", "नीचे दिये गये उदाहरणों को देखें:"),
  one("{draw:example1}"),
  both(
    "In this example the sum of odd numbers is 23 hence the answer will be ‘D’. Click on D answer option to give your answer. In the main test you have to answer similarly.",
    "उपरोक्त उदाहरण में विषम संख्याओं का योग 23 है। अतः सही उत्तर विकल्प D होगा, अपना उत्तर माऊस की सहायता से विकल्प D का चयन करके दर्शाना है और मुख्य परीक्षण में भी इसी प्रकार प्रश्नों के उत्तर देने हैं।",
  ),
  both("Now look at the second example:", "अब दूसरा उदाहरण देखें-"),
  one("{draw:example2}"),
  both(
    "In this example the sum of odd numbers is 26 hence the answer will be B . Click on B answer option to give your answer.",
    "इस उदाहरण में विषम संख्याओं का योग 26 है जो विकल्प B के समक्ष दर्शाया गया है अतः अपना उत्तर माऊस की सहायता से विकल्प B का चयन करके दर्शायें।",
  ),
];

/**
 * The sentence of Test 3 that names the questions on each map, as the hall
 * words it. It is true only while every map of the paper has the same
 * number of questions.
 */
const GRIDS_EACH: InstructionBlock = {
  en: "This test contains {maps} grids having {perMap} questions each. After completion of every grid comprising of {perMap} questions click on the save and next button to go to the next grid.",
  hi: "इस परीक्षण में {maps} ग्रिड होंगे और प्रत्येक ग्रिड में {perMap} प्रश्न होंगें । प्रत्येक ग्रिड में {perMap} प्रश्नों की समाप्ति के पश्चात save and next का विकल्प बटन आयेगा जिसको क्लिक करके आप अगले ग्रिड पर जा सकते हैं ।",
};

/** The same sentence with the total only, for a paper whose maps differ in size: see instructionsFor. */
const GRIDS_TOTAL: InstructionBlock = {
  en: "This test contains {maps} grids having {questions} questions in all. After completion of every grid click on the save and next button to go to the next grid.",
  hi: "इस परीक्षण में {maps} ग्रिड होंगे और कुल {questions} प्रश्न होंगें । प्रत्येक ग्रिड के प्रश्नों की समाप्ति के पश्चात save and next का विकल्प बटन आयेगा जिसको क्लिक करके आप अगले ग्रिड पर जा सकते हैं ।",
};

/**
 * Test 3, the Spatial Scanning Test. The hall's example is a picture: a
 * small map beside a table of its two solved routes. The portal cannot
 * draw it, so the line under "Now look at the example given below:" is a
 * place for a picture. Until the owner puts one there the screen shows
 * nothing for it, and "Check this paper" says so.
 *
 * The Hindi block gives the sentence about the grids before its rules and
 * the English block after them, as in the hall.
 */
const SPATIAL: readonly InstructionBlock[] = [
  WILL_VARY,
  one("# Test instructions"),
  one(
    "This test measures your ability to find the shortest possible route between any two locations represented by alphabets from A to Z. You will be shown a map (grid) where dark lines indicate streets. The circles represent barriers which are not to be crossed. Squares containing numbers represent houses. You have to find the shortest possible route between any two locations and the number of the house passed by will be your answer. While finding the shortest possible route certain rules have to be followed:",
  ),
  one("1) The shortest route will always pass by only one house."),
  one("2) The same house can fall in more than one route."),
  one("3) If a route touches only the corner of a house then it will not be counted."),
  one(GRIDS_EACH.en),
  one("The time limit for the test is {minutes} minute(s)."),
  HINDI_HEADING,
  one("यह परीक्षण दो स्थानों के मध्य संभावित सबसे छोटा रास्ता तलाशने की योग्यता का परीक्षण है जिसे यहां A से Z के रूप में दर्शाया गया है।"),
  one(
    "आपको एक (नक्शा) ग्रिड देखने को दिया जायेगा जिसमें गाढ़ी लाइनें सड़के हैं। गोले सड़क में एक ऐसी रूकावट दर्शाते हैं जिनसे होकर आप आगे नहीं जा सकते हैं।",
  ),
  one(
    "नम्बरों वाले चौकोर खाने मकान हैं। आपको दो नम्बरों के बीच कम से कम दूरी के रास्ते का पता लगाना है। जिस मकान के बगल से आप गुजरेंगे उसका नंबर ही आपका उत्तर होगा।",
  ),
  one(GRIDS_EACH.hi),
  one("संभावित सबसे छोटा रास्ता तलाशते समय आपको निम्नलिखित नियमों का ध्यान रखना है-"),
  one("नियम-"),
  one("1. सबसे नजदीक का रास्ता केवल एक मकान से होकर जायेगा।"),
  one("2. एक मकान एक से अधिक रास्तों में पड़ सकता है।"),
  one("3. यदि रास्ता केवल मकान के कोने से होकर जाता है तो उसे मकान से होकर गुजरा नहीं माना जायेगा।"),
  one("इस परीक्षण हेतु समय सीमा {minutes} मिनट है ।"),
  both("Now look at the example given below:", "नीचे दिये गये उदाहरण को देखें:"),
  one("{picture: the example map with its two solved routes}"),
  both(
    "The shortest route from A to Z passes from building 1. Similarly from E to S the shortest route passes from building 5. Mark your answer by clicking on the answer button 1 for question number 1 and answer button 5 for question number 2. In the main test you have to answer similarly.",
    "A से Z के बीच सबसे नजदीक का रास्ता 1 नंबर मकान से होकर जायेगा। इसी प्रकार E से S के बीच 5 नंबर का मकान आयेगा। अपना उत्तर माऊस की सहायता से प्रश्न 1 के लिए विकल्प 1 का एवं प्रश्न 2 के लिए विकल्प 5 चयन करके दर्शाना है और मुख्य परीक्षण में भी इसी प्रकार प्रश्नों के उत्तर देने हैं।",
  ),
];

/**
 * Test 4, the Information Ordering Test. The hall prints the nine points
 * in Hindi, then the two tables, then the nine points in English and the
 * two tables again; so does this text. Table 1 is drawn from the paper's
 * own table and carries the hall's two notes; Table 2 carries its own
 * title. The two examples are solved under the paper's Table 1, so no
 * "Hence Answer is 5" is written here: the drawing of the solution ends
 * with that sentence and the answer it has worked out.
 *
 * The hall also shows a small labelled question after each list of points,
 * with lines from the points to its parts. The portal has no drawing for
 * it and the text does not speak of it.
 */
const ORDERING: readonly InstructionBlock[] = [
  WILL_VARY,
  HINDI_HEADING,
  one("1. यह दिये हुए निर्देशों के अनुसार कार्य करने की योग्यता का परीक्षण है।"),
  one("2. इस परीक्षण में {questions} प्रश्न हैं।"),
  one("3. प्रश्नों को परीक्षण में दी गई तालिका 1 और तालिका 2 की सहायता से हल करना है ।"),
  one("4. प्रत्येक प्रश्न में एक टेस्ट आकृति दी गई है।"),
  one("5. प्रत्येक प्रश्न में एक सिरीज में A से D तक प्रोसेस बॉक्स दिये गये हैं ।"),
  one("6. प्रत्येक प्रोसेस बॉक्स भी तीन भागों (लेवेल)में विभाजित है जिसे 1, 2, और 3 नाम दिया गया है ।"),
  one("7. प्रत्येक स्तर में ‘X’ का चिन्ह होगा अथवा नहीं होगा ।"),
  one("8. जिस स्तर में ‘X’ का चिन्ह होगा उस स्तर में Table 1 के अनुसार अंको को जोड़ना अथवा घटाना होगा ।"),
  one("9. जिस स्तर में ‘X’ का चिन्ह नहीं होगा उस स्तर में कोई परिवर्तन नहीं होगा ।"),
  one("# Table 1/तालिका 1"),
  one("{draw:table1}"),
  one("# Table 2/तालिका 2"),
  one("{draw:table2}"),
  one("# Instructions:"),
  one("1. This is a test of ability to act according to given instructions."),
  one("2. There are {questions} questions in this test."),
  one("3. To solve questions in this test refer to Table 1 and table 2."),
  one("4. Each question consists of a Test figure located at the start of the question."),
  one("5. There is a series of process box which is shown as A, B, C and D."),
  one("6. Each process box is divided into three different parts (level) named as 1, 2, and 3."),
  one("7. Each level may or may not have ‘X’ sign."),
  one("8. Level having ‘X’ sign means either addition or subtraction to be done as indicated in Table 1."),
  one("9. Absence of ‘X’ sign means nothing to be done at that level."),
  one("# Table 1/तालिका 1"),
  one("{draw:table1}"),
  one("# Table 2/तालिका 2"),
  one("{draw:table2}"),
  both("Steps to solve the test are:", "परीक्षण को नीचे दिये क्रम के अनुसार हल करें"),
  both(
    "(1) First step is to know the value of the test figure from table 2.",
    "(1) सर्वप्रथम टेस्ट आकृति का मूल्य, आकृति तालिका 2 से ज्ञात करें।",
  ),
  both(
    "(2) Add or subtract A-D process box value which has sign of (X) to the value of test figure.",
    "(2) टेस्ट आकृति के मूल्य में (X) के चिह्न वाले प्रत्येक प्रोसेस बॉक्स के A-D तक के स्तरों का मूल्य जोड़ें अथवा घटाएं ।",
  ),
  both(
    "(3) Find out the corresponding figure from figure table 2 by using the value of last solved level of box D.",
    "(3) प्रोसेस बॉक्स D के अंतिम स्तर में प्राप्त संख्या के मूल्य से संबंधित आकृति, आकृति तालिका 2 से ज्ञात करें ।",
  ),
  both("(4) Mark correct option according to figure.", "(4) प्राप्त आकृति से संबंधित उत्तर विकल्प को चुनें"),
  both("Here are some examples:", "यहां कुछ उदाहरण दिये हुए हैं:"),
  both("# Example - 1", "# उदाहरण - 1"),
  one("{draw:example1}"),
  both("Step wise solved example No. 1", "क्रमवार हल किया हुआ उदाहरण 1"),
  one("{draw:solution1}"),
  both("# Example - 2", "# उदाहरण - 2"),
  one("{draw:example2}"),
  both("Step wise solved example No. 2", "क्रमवार हल किया हुआ उदाहरण 2"),
  one("{draw:solution2}"),
];

/**
 * The portal's own line under the Personality text. The hall's text says
 * two scores are made from the answers; on this portal none is, and the
 * student is told so before he starts.
 */
export const NOT_MARKED_HERE: InstructionBlock = {
  en: "On this portal the Personality Test is for practice of the screen and the pace. Its key is not public, so it is not marked here and does not change your result.",
  hi: "इस पोर्टल पर व्यक्तित्व परीक्षण स्क्रीन और गति के अभ्यास के लिए है। इसकी उत्तर कुंजी सार्वजनिक नहीं है, इसलिए यहाँ इसमें अंक नहीं दिए जाते और इससे आपके परिणाम पर कोई असर नहीं पड़ता।",
};

/**
 * Test 5, the Personality Test. Its two examples are words, not drawings:
 * a statement and its three choices, each line in English and in Hindi.
 * The portal's own line (above) stands last.
 */
const PERSONALITY: readonly InstructionBlock[] = [
  WILL_VARY,
  one("# Test instructions"),
  one(
    "This test contains {questions} questions and you have to answer them according to your interest and views. Based on your answers, two different dimensions of your personality would be evaluated and two separate scores would be generated. It is mandatory for you to qualify on both the dimensions of personality for being suitable in this test.",
  ),
  one("The time limit for the test is {minutes} minute(s)."),
  HINDI_HEADING,
  one(
    "इस प्रश्नावली में कुल {questions} प्रश्न हैं जिनका उत्तर आपको अपनी अभिरूचि और दृष्टिकोण के आधार पर देना है। आपके द्वारा दिये गये उत्तर के आधार पर आपके व्यक्तित्व के दो विभिन्न आयामों का मूल्यांकन किया जायेगा और इस परीक्षण के आधार पर दो अलग- अलग स्कोर निर्गत होंगे। आपको इस परीक्षण में सफल होने हेतु व्यक्तित्व के दोनों ही आयामों में उत्तीर्ण होना अनिवार्य है।",
  ),
  one("इस परीक्षण हेतु समय सीमा {minutes} मिनट है।"),
  both("Look at the example given below:", "नीचे दिये गये उदाहरण को देखें:"),
  both("1. I like to watch team games.", "1. मैं टीम वाले खेलों को देखना पसंद करता हूं।"),
  both("A) Yes", "A) हाँ"),
  both("B) Occasionally", "B) कभी कभी"),
  both("C) no.", "C) नहीं"),
  both("2. I prefer people who:", "2. मैं ऐसे लोगों को पसंद करता हूं जो"),
  both("A) are reserved,", "A) गम्भीर हों"),
  both("B) (are) in between,", "B) दोनों के बीच के हों"),
  both("C) make friends quickly", "C) जल्दी दोस्त बना लेते हों"),
  both(
    "Please mark your answer by clicking on your preferred answer option.",
    "(कथनों का उत्तर अपने लिये उपयुक्त विकल्पों का चयन कर के दें।)",
  ),
  both("When you answer keep these four points in mind:", "(प्रश्नों का उत्तर देते समय इन चार बातों का ध्यान रखें-)"),
  both(
    "1. Give the first natural answer as it comes to you.",
    "1. आपको किसी प्रश्न पर ज्यादा सोचने की आवश्यकता नहीं है। सबसे पहले जो उत्तर मन में आता हो उस पर ही निशान लगाएं।",
  ),
  both(
    "2. Try not to fall back on the middle, ‘uncertain’ answers except when the answer at either end is really impossible for you.",
    "2. बीच वाले अनिश्चित उत्तरों का सहारा लेने की कोशिश न करें इन्हें तभी चुनें जब अन्य विकल्प आपके लिए चुनना मुश्किल हो।",
  ),
  both(
    "3. Be sure not to skip anything, but try to answer every question, somehow.",
    "3. इस बात का ख्याल रखें कि कोई प्रश्न छूटने न पाएं। प्रत्येक प्रश्न का उत्तर देने का प्रयत्न करें।",
  ),
  both(
    "4. Answer as honestly as possible what is true of you.",
    "4. सभी प्रश्नों का उत्तर पूरी सच्चाई और ईमानदारी के साथ दें।",
  ),
  NOT_MARKED_HERE,
];

/**
 * Section Controller, Test 2, the Concentration Test, in the words of the
 * official sample booklet. Its two examples are pictures of grids, so each
 * is a place for a picture the owner uploads; the sentence under each
 * gives the counts of the booklet's own example grid. The booklet names
 * its 10 grids and 30 questions; here those are the paper's own numbers.
 */
const CONCENTRATION: readonly InstructionBlock[] = [
  WILL_VARY,
  one("# Test instructions"),
  one(
    "This aptitude test assesses your concentration. In this test, you will see groups of dots in different grids. These dots are arranged in groups of 5, 6, and 7 and are placed randomly. Your task is to determine how many groups of 5, 6, and 7 dots are present in each grid. Note that the grids also contain groups of 4 and 8 dots, but you should not count them.",
  ),
  one("There are a total of {maps} grids in this test, with {questions} questions related to them."),
  HINDI_HEADING,
  one(
    "यह अभिवृत्ति परीक्षण आपकी एकाग्रता का आकलन करता है। इस परीक्षण में आपको विभिन्न ग्रिडों में बिंदुओं के समूह दिखाई देंगे। ये बिंदु 5, 6 और 7 के समूहों में व्यवस्थित हैं तथा इन्हें यादृच्छिक (रैंडम) रूप से रखा गया है। आपका कार्य है कि प्रत्येक ग्रिड में 5, 6 और 7 बिंदुओं वाले समूहों की संख्या ज्ञात करें। ध्यान दें कि ग्रिडों में 4 और 8 बिंदुओं के समूह भी होंगे, लेकिन आपको उन्हें नहीं गिनना है।",
  ),
  one("इस परीक्षण में कुल {maps} ग्रिड हैं, जिनसे संबंधित {questions} प्रश्न पूछे जाएंगे।"),
  both("For example, look at Grid 1 below.", "उदाहरण के रूप में नीचे दिए गए ग्रिड 1 को देखें।"),
  one("{picture: example grid 1}"),
  both(
    "In example 1 for questions 1-3, the number of groups containing 5 dots is 10, the number of groups containing 6 dots is 9, and the number of groups containing 7 dots is 7. Here, the number of groups containing 4 dots is 1 and the number of groups containing 8 dots is also 1, but these are not to be counted.",
    "उदाहरण 1 के प्रश्न 1 से 3 में, 5 बिंदुओं वाले समूहों की संख्या 10, 6 बिंदुओं वाले समूहों की संख्या 9 तथा 7 बिंदुओं वाले समूहों की संख्या 7 है। यहाँ 4 बिंदुओं वाले समूहों की संख्या 1 तथा 8 बिंदुओं वाले समूहों की संख्या भी 1 है, परंतु इनकी गणना नहीं करनी हैं।",
  ),
  both("Similarly, look at Example Grid 2.", "इसी प्रकार, उदाहरण ग्रिड 2 को देखें।"),
  one("{picture: example grid 2}"),
  both(
    "In example 2 for questions 4-6, the number of groups containing 5 dots is 9, the number of groups containing 6 dots is 9, and the number of groups containing 7 dots is 8. Here also, the number of groups containing 4 dots is 1 and the number of groups containing 8 dots is 1, but these are not to be counted.",
    "उदाहरण 2 के प्रश्न 4 से 6 में, 5 बिंदुओं वाले समूहों की संख्या 9, 6 बिंदुओं वाले समूहों की संख्या 9 तथा 7 बिंदुओं वाले समूहों की संख्या 8 है। यहां 4 बिंदु वाले समूह की संख्या 1 तथा 8 बिंदु वाले समूह की संख्या भी 1 है परंतु इनकी गणना नहीं करनी है।",
  ),
];

/**
 * Section Controller, Test 5, the Personality Test, in the words of the
 * official sample booklet. The booklet is on paper and speaks of "this
 * booklet" and of marking Y or N "on your answer sheet"; here the
 * candidate chooses Y or N on the screen, and those few words say so.
 */
const PERSONALITY_YN: readonly InstructionBlock[] = [
  WILL_VARY,
  one("# Test instructions"),
  one(
    "In this test, you will find several statements. Read each statement carefully. If the statement appears to be true or you agree with it, choose Y. If the statement appears to be false than true or you disagree with it, choose N.",
  ),
  one("Please make sure to answer every statement. You may feel that many statements are similar, but in reality, no two statements are exactly the same."),
  HINDI_HEADING,
  one(
    "इस परीक्षण में आपको कुछ कथन मिलेंगे। प्रत्येक कथन को सावधानीपूर्वक पढ़ें। यदि कथन सही प्रतीत होता है या आप उससे सहमत हैं, तो Y चुनें। यदि कथन आपको गलत प्रतीत होता है या आप उससे असहमत हैं, तो N चुनें।",
  ),
  one("कृपया प्रत्येक कथन का उत्तर अवश्य दें। आपको लग सकता है कि कई कथन एक जैसे हैं, लेकिन वास्तव में कोई भी दो कथन पूर्णतः समान नहीं हैं।"),
  both("Look at the examples given below. Each question has two possible responses.", "नीचे दिए गए उदाहरणों को पढ़ें। प्रत्येक प्रश्न के दो संभावित उत्तर दिए गए हैं।"),
  both("1. In my free time, I like to read books. (Y) (N)", "1. खाली समय में मुझे किताबें पढ़ना पसंद है। (Y) (N)"),
  both("2. When making decisions, I carefully think things through before deciding. (Y) (N)", "2. निर्णय लेते समय मैं सोच-समझकर फैसला करता हूँ। (Y) (N)"),
  both("While answering the questions, keep the following points in mind:", "प्रश्नों का उत्तर देते समय निम्नलिखित बातों का ध्यान रखें:"),
  both(
    "There is no need to spend too much time thinking about any question. Mark the answer that first comes to your mind.",
    "किसी भी प्रश्न पर अधिक सोच-विचार करने की आवश्यकता नहीं है। जो उत्तर सबसे पहले मन में आए, उसी को चिह्नित करें।",
  ),
  both("Make sure that no question is left unanswered. It is mandatory to answer all questions.", "ध्यान रखें कि कोई भी प्रश्न छूटने न पाए। सभी प्रश्नों का उत्तर देना अनिवार्य है।"),
  both("Choose the answer that is true for you and respond with honesty and sincerity.", "जो उत्तर आपके लिए सही हो, वही उत्तर सत्यता और ईमानदारी से दें।"),
  NOT_MARKED_HERE,
];

/**
 * Metro, Test 1, the Memory Test, in the words of the sample test. The
 * sample names its own numbers (two parts, three stations, one minute a
 * screen); here the parts and the minutes are the paper's own. The two
 * example maps are pictures, so each is a place for a picture the owner
 * uploads; the sentence under them gives the answers of the sample's own
 * example and is the owner's to change with his pictures.
 */
const METRO_MEMORY: readonly InstructionBlock[] = [
  WILL_VARY,
  one("# Test instructions"),
  one(
    "This is a test of memory. This test is in {maps} parts. In each part there is a Memory Screen and a Test Screen. On Memory Screen you will see a railway map with names of railway stations. Your task is to memorize the location of stations. After allotted time of {studyMin} minute(s) Test Screen will appear. On this screen you will find the same railway map having English alphabets (A, B, C, D, and E) in place of stations. The names of stations are written beside the railway map. You are required to recall the location of each station in the map. The alphabet that shows the position of the station in the map will be your answer. Time allotted for Test Screen is {answerMin} minute(s).",
  ),
  one(
    "After completion of a part there is an interval of {gapMin} minute(s) and subsequently the next part will follow. Like part one you have to attempt every part: each has a Memory Screen for {studyMin} minute(s) and a Test Screen for {answerMin} minute(s). The screens change by themselves when their time is over.",
  ),
  one("The time limit for the test is {minutes} minute(s), the intervals included."),
  HINDI_HEADING,
  one(
    "यह एक स्मृति परीक्षण है। यह परीक्षण {maps} भागों में विभाजित है। प्रत्येक भाग में एक स्मृति स्क्रीन एवं एक परीक्षण स्क्रीन होगा। स्मृति स्क्रीन पर आप एक रेलवे मानचित्र देखेंगे जिसमें स्टेशनों के नाम दिए हैं। आपको मानचित्र में इन स्टेशनों की स्थिति याद करनी है। {studyMin} मिनट के नियत समय के बाद परीक्षण स्क्रीन आएगा। इस स्क्रीन पर आपको वही रेलवे मानचित्र मिलेगा किंतु स्टेशनों के स्थान पर अँग्रेज़ी के अक्षर (A, B, C, D एवं E) दिए होंगे। स्टेशनों के नाम रेलवे मानचित्र के पास दिए गये हैं। आपको मानचित्र में प्रत्येक स्टेशन की स्थिति बतानी है। वह अक्षर जो मानचित्र में स्टेशन के स्थान पर आता है वही आपका उत्तर होगा। परीक्षण स्क्रीन की समय सीमा {answerMin} मिनट की होगी।",
  ),
  one(
    "एक भाग के ख़त्म होने के बाद {gapMin} मिनट का अंतराल होगा। इसके बाद अगला भाग आएगा। भाग एक के समान आपको प्रत्येक भाग करना है: प्रत्येक में {studyMin} मिनट की स्मृति स्क्रीन एवं {answerMin} मिनट की परीक्षण स्क्रीन होगी। समय पूरा होते ही स्क्रीन अपने आप बदल जाती है।",
  ),
  one("इस परीक्षण हेतु समय सीमा, अंतराल सहित, {minutes} मिनट है।"),
  both(
    "Observe the example of map given below and try to memorize the location of stations:",
    "उदाहरण के लिए नीचे दिए मानचित्र का अवलोकन कीजिए और स्टेशनों को याद करने का प्रयास कीजिए।",
  ),
  one("{picture: example map with the names of its stations (Memory Screen)}"),
  both(
    "Then look at the map given below and for each given station find out the alphabet that shows the location of stations as on the previously shown map.",
    "इसके पश्चात नीचे दिए गये मानचित्र को देखें तथा दिए गये स्टेशनों के नाम की स्थिति मानचित्र में दिए गये अक्षरों के स्थान पर प्रदर्शित करें, जैसा आपने पहले के मानचित्र में देखा था।",
  ),
  one("{picture: the same example map with letters in place of the names (Test Screen)}"),
  both(
    "Answer for example 1 is C, for 2 is A and for 3 is B. Give answer by clicking on the appropriate answer option through the mouse.",
    "उदाहरण 1 का उत्तर ‘C’ है, 2 का ‘A’ एवं 3 का उत्तर ‘B’ है। अपना उत्तर माऊस की सहायता से उपयुक्त विकल्प पर क्लिक करके दें।",
  ),
];

/**
 * Metro, Test 2, the Intelligence Test (parts to be fitted together), in
 * the words of the sample test. Its two practice questions are pictures of
 * the owner's; the sentences under them give the sample's own answers.
 */
const METRO_INTELLIGENCE: readonly InstructionBlock[] = [
  WILL_VARY,
  one("# Test instructions"),
  one(
    "This is a test of intelligence. There are {questions} questions in this test. In each question you are to decide which figure shows the parts given in left hand box correctly fitted together. Sometimes the parts have to be turned around, and sometimes they have to be turned over in order to make them fit.",
  ),
  one("The time limit for this test is {minutes} minute(s)."),
  HINDI_HEADING,
  one(
    "यह एक बुद्धि परीक्षण है। इस परीक्षण में {questions} प्रश्न हैं। प्रत्येक प्रश्न में आपको यह बताना है कि किस आकृति में बायीं ओर दिये गये चौकोर में दिखाये टुकड़े सही तरह से जुड़ी स्थिति में दिए गये हैं। कभी-कभी आकृति के हिस्सों को ठीक से जोड़ने के लिए दिये गये हिस्सों को घुमाना या उलटना पड़ सकता है।",
  ),
  one("इस परीक्षण के लिए समय सीमा {minutes} मिनट है।"),
  both("Here are some practice questions.", "नीचे कुछ अभ्यास प्रश्न दिये जा रहे हैं।"),
  one("# Practice Question 1"),
  one("{picture: practice question 1}"),
  both(
    "Look at the figures in the box at left hand corner. There are two parts in it. Now look at the five figures in boxes labelled 1, 2, 3, 4 and 5. You are to decide which figure shows how these parts can fit together. Figure 5 does look as the part in the left hand corner box would look when fitted together.",
    "बायीं ओर दिये गये चौकोर में दी गयी आकृति को देखें। यह आकृति दो भागों में है। दायीं ओर 5 चौकोर दिये गये हैं जिन्हें 1, 2, 3, 4 एवं 5 अंकों से प्रदर्शित किया गया है। आपको यह तय करना है कि किस संख्या वाला चौकोर बायीं ओर दी गयी आकृति के आपस में जुड़े हुए टुकड़े दिखाता है। आप देखेंगे कि 5 की संख्या वाला चौकोर, आकृति के ठीक प्रकार से जुड़े हुए टुकड़े प्रदर्शित करता है।",
  ),
  one("# Practice Question 2"),
  one("{picture: practice question 2}"),
  both(
    "On similar lines, decide which of the figures in boxes labelled 1, 2, 3, 4 and 5 looks as the parts in the left hand corner box would look when fitted together. As you will notice Figure 3 is the correct answer.",
    "इसी प्रकार बताएँ कि चौकोर संख्या 1 से 5 में दी गयी कौन सी आकृति, बायीं ओर दी गयी आकृति को ठीक प्रकार से जुड़े रूप में प्रदर्शित करती है। जैसा कि आप पाएँगे कि आकृति संख्या 3 सही उत्तर है।",
  ),
];

/**
 * Metro, Test 3, the Power of Observation Test (six figures A to F, one of
 * them different), in the words of the sample test. Its two practice
 * problems are pictures of the owner's.
 */
const METRO_OBSERVATION: readonly InstructionBlock[] = [
  WILL_VARY,
  one("# Test instructions"),
  one(
    "This is a test of Power of Observation. There are {questions} questions in this test. In each problem, 6 figures A, B, C, D, E and F are given. Out of these, five figures are identical and one figure is different than the others in some respect. You are required to identify the dissimilar figure.",
  ),
  one("The time limit for this test is {minutes} minute(s)."),
  HINDI_HEADING,
  one(
    "यह अवलोकन क्षमता का परीक्षण है। इस परीक्षण में {questions} प्रश्न हैं। प्रत्येक प्रश्न में 6 आकृतियां A, B, C, D, E एवं F दी गई हैं। इनमें पांच आकृतियां एक समान हैं जबकि एक आकृति अन्य से कुछ भिन्न है। आपको भिन्न या असमान आकृति को पहचानना है।",
  ),
  one("इस परीक्षण के लिए समय सीमा {minutes} मिनट है।"),
  both("Here are some practice problems:", "यहां कुछ अभ्यास प्रश्न दिये गये हैं।"),
  one("# Practice Problem 1"),
  one("{picture: practice problem 1}"),
  both(
    "In the above Practice Problem the figures A, C, D, E and F are similar but figure ‘B’ is different. Therefore, ‘B’ is the correct answer for Practice Problem - 1. Give answer by clicking on the appropriate answer option through the mouse.",
    "उपरोक्त अभ्यास प्रश्न में आकृति B भिन्न है जबकि आकृतियां A, C, D, E एवं F एक समान हैं। अतः अभ्यास प्रश्न -1 के लिए B सही उत्तर होगा। माउस की सहायता से उपयुक्त उत्तर पर क्लिक करके उत्तर दें।",
  ),
  one("# Practice Problem 2"),
  one("{picture: practice problem 2}"),
  both(
    "Try Practice Problem - 2 on similar lines. A careful look at the figures will indicate that figure ‘F’ is dissimilar.",
    "इसी प्रकार अभ्यास प्रश्न -2 हल करने का प्रयास करें। आकृतियों को सावधानीपूर्वक देखने से ज्ञात होता है कि आकृति ‘F’ भिन्न है।",
  ),
];

/**
 * Metro, Test 4, the Field Independence Test (a simple form hidden in one
 * of five complex figures), in the words of the sample test. Its two
 * examples are pictures of the owner's. The sample gives this test no
 * sentence about the time; the screen prints the time above the text.
 */
const METRO_FIELD: readonly InstructionBlock[] = [
  WILL_VARY,
  one("# Test instructions"),
  one(
    "This test assesses your ability to find a simple figure hidden in a complex pattern. In this test you will be shown a simple form below which five complex figures namely 1, 2, 3, 4 and 5 are given. Out of the five complex figures, your task is to find out the one in which simple form is hidden. Please remember that the shape, size and direction of the simple form is exactly the same in complex figure. You are required to indicate the option that shows your answer.",
  ),
  HINDI_HEADING,
  one(
    "यह परीक्षण आपको जटिल आकृति में से सरल आकृति खोजने की योग्यता का मापन करता है। इस परीक्षण में आपको एक सरल आकृति तथा नीचे 1, 2, 3, 4 व 5 जटिल आकृतियाँ दिखायी जाएँगी। आपको इन पांच जटिल आकृतियों में से सरल आकृति किसमें छिपी है उसे खोजना है। ध्यान रहे कि सरल आकृति का आकार-प्रकार व दिशा जटिल आकृति में बिल्कुल ज्यों की त्यों दी गई है। अपना उत्तर देने के लिए आपको सही विकल्प का चयन करना है।",
  ),
  both("Look at the example figure given below:", "नीचे दिए गए उदाहरण आकृति को देखें :"),
  one("{picture: practice question 1}"),
  one("{picture: practice question 2}"),
  both("The correct answer for practice question 1 is ‘5’, for 2 is 4.", "अभ्यास प्रश्न 1 का सही उत्तर 5 एवं 2 का 4 है।"),
];

/**
 * The starting text by the id of the kind (lib/exam/asm.ts, lib/exam/sc.ts,
 * lib/exam/metro.ts). Metro's Personality Test is Station Master's, in the
 * same words.
 * Section Controller's Tests 1, 3 and 4 are the same tests as Station
 * Master's, with the same official examples, and start with the same text.
 */
const STARTING: Readonly<Record<string, readonly InstructionBlock[]>> = {
  asm_intelligence: INTELLIGENCE,
  asm_attention: ATTENTION,
  asm_spatial: SPATIAL,
  asm_ordering: ORDERING,
  asm_personality: PERSONALITY,
  "section-controller_intelligence": INTELLIGENCE,
  "section-controller_concentration": CONCENTRATION,
  "section-controller_spatial": SPATIAL,
  "section-controller_ordering": ORDERING,
  "section-controller_personality": PERSONALITY_YN,
  "train-operator_memory": METRO_MEMORY,
  "train-operator_intelligence": METRO_INTELLIGENCE,
  "train-operator_observation": METRO_OBSERVATION,
  "train-operator_field": METRO_FIELD,
  "train-operator_personality": PERSONALITY,
};

/**
 * The instruction text a new paper of this kind starts with, marks and all.
 * A fresh copy each time, so a caller may change what it gets. Empty for a
 * kind that has no starting text.
 */
export function startingInstructions(kind: string): InstructionBlock[] {
  const blocks = Object.prototype.hasOwnProperty.call(STARTING, kind) ? STARTING[kind] : [];
  return blocks.map((block) => ({ ...block }));
}

/**
 * The paragraphs of a paper, worded so that every mark in them can be
 * filled for this paper. Call it before the marks are filled.
 *
 * Only one sentence needs it. Test 3 names the questions on each map, and
 * when the maps of a paper differ in size (or it has no map yet) there is
 * no such number: the mark would be left standing on the screen. That
 * sentence is then given with the total only, which is true of any paper.
 *
 * The sentence is looked for by its exact words, in either language and
 * wherever it stands: alone in a paragraph of one language (as in the
 * starting text, where it stands on both sides), beside its translation,
 * or inside a longer paragraph. Words the owner wrote himself are never
 * touched.
 */
export function instructionsFor(blocks: readonly InstructionBlock[], counts: { perMap: number | null }): InstructionBlock[] {
  if (counts.perMap !== null) return blocks.map((block) => ({ ...block }));
  const reworded = (text: string) => text.split(GRIDS_EACH.en).join(GRIDS_TOTAL.en).split(GRIDS_EACH.hi).join(GRIDS_TOTAL.hi);
  return blocks.map((block) => ({ ...block, en: reworded(block.en), hi: reworded(block.hi) }));
}

/**
 * The words of the general instructions that name the one test with grids
 * (Station Master's Test 3), and the words that name Section Controller's
 * two (its Tests 2 and 3). Nothing else of the three points changes.
 */
const TWO_GRID_TESTS: readonly (readonly [string, string])[] = [
  ["Special instructions for test number 3 (Spatial Scanning test):", "Special instructions for test number 2 (Concentration test) and test number 3 (Spatial Scanning test):"],
  ["Except for test number 3 of Spatial Scanning,", "Except for test number 2 of Concentration and test number 3 of Spatial Scanning,"],
  ["In test number 3 of Spatial Scanning,", "In test number 2 of Concentration and test number 3 of Spatial Scanning,"],
  ["परीक्षण संख्या तीन (स्पेशियल स्कैनिंग परीक्षण) के सम्बंध में", "परीक्षण संख्या दो (एकाग्रता परीक्षण) तथा परीक्षण संख्या तीन (स्थानिक क्षमता परीक्षण) के सम्बंध में"],
  ["जब आप परीक्षण तीन (स्पेशियल स्कैनिंग परीक्षण) के अतिरिक्त", "जब आप परीक्षण दो (एकाग्रता परीक्षण) तथा परीक्षण तीन (स्थानिक क्षमता परीक्षण) के अतिरिक्त"],
  ["परीक्षण 3 (स्पेशियल स्कैनिंग परीक्षण) में जब आप", "परीक्षण 2 (एकाग्रता परीक्षण) तथा परीक्षण 3 (स्थानिक क्षमता परीक्षण) में जब आप"],
];

/**
 * Metro: the special point of the procedure, about its Test 1. The Memory
 * Test has no Save & Next: every screen of it is turned by the clock.
 */
const MEMORY_SPECIAL: Bilingual = {
  en: "Special instructions for test number 1 (Memory test): The test is shown one part at a time. In every part the Memory Screen and then the Test Screen open by themselves and close by themselves when their time is over. Once a part is over you cannot go back to it.",
  hi: "परीक्षण संख्या एक (स्मृति परीक्षण) के सम्बंध में विशेष निर्देश: यह परीक्षण एक समय पर एक ही भाग दिखाता है। प्रत्येक भाग में पहले स्मृति स्क्रीन और फिर परीक्षण स्क्रीन अपने आप खुलती है और समय पूरा होते ही अपने आप बंद हो जाती है। एक भाग समाप्त होने के बाद आप उस पर वापस नहीं जा सकते।",
};

/** Metro: the words of the two points about the palette that name the one test shown a part at a time. */
const MEMORY_TEST_WORDS: readonly (readonly [string, string])[] = [
  ["Except for test number 3 of Spatial Scanning,", "Except for test number 1 of Memory,"],
  ["In test number 3 of Spatial Scanning,", "In test number 1 of Memory,"],
  ["जब आप परीक्षण तीन (स्पेशियल स्कैनिंग परीक्षण) के अतिरिक्त", "जब आप परीक्षण एक (स्मृति परीक्षण) के अतिरिक्त"],
  ["परीक्षण 3 (स्पेशियल स्कैनिंग परीक्षण) में जब आप", "परीक्षण 1 (स्मृति परीक्षण) में जब आप"],
];

export type PaletteStatus = "Answered" | "Not Answered" | "Not Visited";

/**
 * One numbered point of the general instructions. `legend`: the hall shows
 * a small picture of these palette symbols under the point.
 */
export interface GeneralPoint extends Bilingual {
  legend?: readonly PaletteStatus[];
}

/** One of the three lists of the general instructions, with its heading. The points are numbered from 1 in each list. */
export interface GeneralPart {
  heading: Bilingual;
  points: GeneralPoint[];
}

export interface GeneralInstructions {
  title: Bilingual;
  parts: GeneralPart[];
  /** The page after the instructions: the sentence above the tick box, and the words beside it. */
  ready: { ask: Bilingual; agree: Bilingual };
}

/**
 * The general instructions of an exam, as the hall shows them before
 * Test 1; null for an exam that has none here.
 *
 * `restMin` is the break between two tests of the Full Mock. The hall's is
 * one minute and its words are kept exactly for that; another length is
 * written into the same sentence, and with no break at all the two points
 * that speak of a rest are left out.
 *
 * Where the hall's page shows a small picture of a button inside a
 * sentence, the text holds the button's name in square brackets:
 * "[(i) Group Instructions]", "[(i) Instructions]", and "[(i)]" for the
 * icon beside the test's name. A screen may draw them as buttons.
 *
 * The hall's special point about Test 3 names the numbers of its sample
 * paper (4 questions on 2 grids, 2 on each). They are left out here, with
 * the fewest changed words, so that the point is true of every paper.
 *
 * Three more sentences speak of the hall's own sample paper and would be
 * untrue here. They are worded for this portal: the first point ("This is
 * a practice question paper."), the point about what the Group
 * Instructions icon shows (here it shows the test that is being taken),
 * and the point about saving (here the Save button saves, and nothing is
 * said about a sample paper).
 */
export function generalInstructions(exam: string, restMin: number = 1): GeneralInstructions | null {
  if (exam !== "asm" && exam !== "section-controller" && exam !== "train-operator") return null;
  const rest = Number.isInteger(restMin) && restMin >= 1 ? restMin : 0;

  const general: GeneralPoint[] = [
    {
      en: "This is a practice question paper.",
      hi: "यह एक अभ्यास प्रश्न पत्र है।",
    },
    {
      en: "In the actual test the number of questions and time limit of each test will vary.",
      hi: "वास्तविक परीक्षण के समय प्रत्येक परीक्षण में प्रश्नों की संख्या तथा समय सीमा अलग होगी।",
    },
    {
      en: "There are a total of five tests in this Aptitude test.",
      hi: "इस कम्प्यूटर आधारित अभिवृत्ति परीक्षण में कुल पांच परीक्षण होंगे।",
    },
    {
      en: "Before the start of every test, a screen will appear which will have the test specific instructions explaining the way to solve the test, number of questions and also the time limit. Apart from this, you will be shown examples with solution enabling you to have a better understanding of the test for attempting the test questions.",
      hi: "प्रत्येक परीक्षण के प्रारंभ होने से पूर्व कम्प्यूटर स्क्रीन पर निर्देश आएगा जिसमें प्रश्नों की संख्या, उन्हें हल करने का तरीका एवं समय-सीमा आपको बतायी जाएगी तथा आपको उदाहरण की सहायता से प्रश्नों को हल करने का तरीका भी समझाया जाएगा, जिन्हें समझकर आप मुख्य परीक्षण भली-भांति हल कर सकेंगे।",
    },
    {
      en: "After completion of allotted time, the instructions screen will be replaced by the main test screen to start the test.",
      hi: "निर्धारित समय के बाद तुरन्त मुख्य परीक्षण प्रारंभ हो जायेगा।",
    },
    {
      en: "If you wish to go through the instructions of the test again then click on [(i) Group Instructions] icon situated at the top right hand corner of your screen.",
      hi: "यदि आप मुख्य परीक्षण के दौरान परीक्षण के निर्देशों को पुनः देखना चाहते हैं तो कम्प्यूटर स्क्रीन के दाहिनी तरफ ऊपर कोने में दिखाये गये [(i) Group Instructions] के बटन को क्लिक् करें ।",
    },
    {
      en: "On clicking this icon you will see the instructions of the test that you are attempting.",
      hi: "इस बटन को क्लिक् करने पर आपको संबंधित परीक्षण के निर्देश दिखाई देंगे ।",
    },
    {
      en: "In case you need to go through general instructions, you can click on [(i) Instructions] the icon given at top right-hand corner.",
      hi: "यदि आपको सामान्य निर्देश (General Instructions) को फिर से देखने की आवश्यकता है तो कम्प्यूटर स्क्रीन के दाहिनी तरफ ऊपर कोने में दिखाये गये [(i) Instructions] के बटन को क्लिक् करें ।",
    },
    ...(rest > 0
      ? [
          {
            en: `After the completion of every test a rest period of ${String(rest).padStart(2, "0")} ${rest === 1 ? "minute" : "minutes"} will be provided to you to be prepared for the next test.`,
            hi: `प्रत्येक परीक्षण के समाप्त होने के उपरांत ${rest} मिनट का विश्राम समय होगा जिस दौरान आप अगले परीक्षण के लिए खुद को तैयार कर सकेंगे।`,
          },
        ]
      : []),
    {
      en: "In the main test you have the facility to scroll down or across for better view of the test questions.",
      hi: "मुख्य परीक्षण में आप प्रश्नों को कंप्यूटर माऊस की सहायता से ऊपर-नीचे अथवा दायें - बायें समायोजित करके अपनी सुविधानुसार देख सकते हैं।",
    },
    {
      en: "Instruction screen and the main test screen will have a countdown timer at the top right hand corner of screen indicating the time in minutes and seconds.",
      hi: "निर्देश स्क्रीन एवं मुख्य परीक्षण स्क्रीन पर दाहिनी तरफ ऊपर की ओर एक समय-सीमा दर्शाने वाला काउंट डाउन टाइमर लगा होगा जो परीक्षण के बचे हुए समय को मिनटों और सेकेण्डों में प्रदर्शित करेगा ।",
    },
    {
      en: "When the timer reaches zero, the examination will end by itself.",
      hi: "मुख्य परीक्षण स्क्रीन पर जब टाइमर ज़ीरो पर पहुंचेगा तो परीक्षण अपने आप समाप्त हो जायेगा।",
    },
  ];

  const procedure: GeneralPoint[] = [
    {
      en: "To select your answer, click with mouse on the button of one of the options.",
      hi: "अपने उत्तर का चयन करने के लिए उत्तर विकल्प पर माऊस की सहायता से क्लिक् करें।",
    },
    {
      en: "Click on the Save button to save your responses. In the actual test your answer will be saved automatically after every click.",
      hi: "अपने उत्तर को सुरक्षित करने के लिए सेव बटन पर क्लिक करें। वास्तविक परीक्षण के समय प्रत्येक क्लिक् के बाद आपका उत्तर अपने आप सुरक्षित (save) हो जायेगा।",
    },
    {
      en: "To deselect your chosen answer, click on the button of the chosen option again.",
      hi: "अपने उत्तर विकल्प को हटाने के लिए माऊस की सहायता से उसी विकल्प पर पुन: क्लिक् करें।",
    },
    {
      en: "To change your chosen answer, click on the button of another option.",
      hi: "अपने उत्तर विकल्प को बदलने के लिए दूसरे विकल्प पर क्लिक् करें।",
    },
    {
      en: "Special instructions for test number 3 (Spatial Scanning test): After every set of questions based on a single grid you have to click on Save & Next button to save and proceed for next set of questions. The next grid will appear only after you press Save & Next button.",
      hi: "परीक्षण संख्या तीन (स्पेशियल स्कैनिंग परीक्षण) के सम्बंध में विशेष निर्देश: मुख्य परीक्षण में एक समय पर एक ही ग्रिड दिखायी देगा तथा उससे सम्बंधित प्रश्न दिखायी देंगे । प्रत्येक ग्रिड के प्रश्नों के बाद Save & Next बटन होगा जिस पर क्लिक् कर के आप दूसरे ग्रिड पर जा सकते हैं। दूसरा ग्रिड तभी आयेगा जब आप पहले ग्रिड के Save & Next बटन पर क्लिक् करेंगे।",
    },
    {
      en: "Except for test number 3 of Spatial Scanning, when you will take your mouse to the icon [(i)] next to main test heading displayed at the left hand corner of the screen the Question Palette will be visible to you while you are attempting main test of every section. This Question Palette will show the status of the questions as to how many have been answered and how many are not answered in every section by means of the following two symbols:",
      hi: "जब आप परीक्षण तीन (स्पेशियल स्कैनिंग परीक्षण) के अतिरिक्त किसी भी परीक्षण में मुख्य परीक्षण के प्रश्नों को हल करेंगे तथा माउस को स्क्रीन के ऊपरी बायें कोने में मुख्य परीक्षण के बगल में दर्शाये गये आइकन [(i)] पर ले कर जायेंगे तो आपको प्रश्न पैलट दिखाई देगा। इस प्रश्न पैलट के द्वारा आपको यह सूचना प्राप्त होगी कि आपने अब तक कितने प्रश्नों को हल किया है तथा कितने प्रश्न हल करने के लिए बचे हैं जिसे दो तरीकों से प्रदर्शित किया जायेगा ।",
      legend: ["Answered", "Not Answered"],
    },
    {
      en: "In test number 3 of Spatial Scanning, when you will take your mouse to the icon [(i)] next to main answer heading displayed at the left hand corner of the screen the Question Palette will be visible to you while you are attempting main test of this section. This Question Palette will show the status of the questions as to how many have been answered, how many are not answered and how many have not been visited in every section by means of the following three symbols:",
      hi: "परीक्षण 3 (स्पेशियल स्कैनिंग परीक्षण) में जब आप माउस को स्क्रीन के ऊपरी बायें कोने में मुख्य परीक्षण के बगल में दर्शाये गये आइकन [(i)] पर ले कर जायेंगे तो आपको प्रश्न पैलट दिखाई देगा। इस प्रश्न पैलट के द्वारा आपको यह सूचना प्राप्त होगी कि आपने अब तक कितने प्रश्नों को हल किया है, कितने प्रश्न हल करने के लिए बचे हैं तथा कितने प्रश्न अभी तक अनदेखे हैं जिसे तीन तरीकों से प्रदर्शित किया जायेगा ।",
      legend: ["Answered", "Not Answered", "Not Visited"],
    },
  ];

  const before: GeneralPoint[] = [
    {
      en: "Understand the examples to do better in the test.",
      hi: "मुख्य परीक्षण को भली-भांति करने के लिए प्रत्येक परीक्षण के उदाहरण को अवश्य समझें।",
    },
    {
      en: "Stay focused on every question of every test throughout so that you are able to gain maximum scores.",
      hi: "अपना ध्यान पूरी तरह से हर परीक्षण के हर प्रश्न पर केन्द्रित करें ताकि आप अधिकतम अंक अर्जित कर सकें।",
    },
    {
      en: "Keep in mind the time allotted for the test and try to finish within the stipulated time.",
      hi: "समय सीमा का ध्यान रखें और निर्धारित समय में ही पूरा परीक्षण हल करने का प्रयत्न करें।",
    },
    {
      en: "If you find any question difficult, don’t waste time on it. Proceed to the next question.",
      hi: "यदि कोई प्रश्न कठिन लगे तो उस पर ज्यादा समय न लगाएं, बल्कि दूसरे प्रश्न को हल करें।",
    },
    ...(rest > 0
      ? [
          {
            en: "In the rest period between two tests try to relax so that you are able to focus again on the next test.",
            hi: "परीक्षण के बीच विश्राम समय का उपयोग अपने मस्तिष्क को विश्राम देने के लिये करें ताकि आप अगले परीक्षण पर पुनः ध्यान केन्द्रित कर सकें।",
          },
        ]
      : []),
  ];

  // Metro has no test with grids. Its one test that is shown a part at a time is Test 1, the Memory Test, where the clock
  // turns the screens: the point about Save & Next is given in those words, and the two points about the palette name Test 1.
  if (exam === "train-operator") {
    const special = procedure.findIndex((point) => point.en.startsWith("Special instructions for test number 3"));
    if (special >= 0) procedure[special] = { ...MEMORY_SPECIAL };
    for (const point of procedure) {
      point.en = MEMORY_TEST_WORDS.reduce((text, [from, to]) => text.split(from).join(to), point.en);
      point.hi = MEMORY_TEST_WORDS.reduce((text, [from, to]) => text.split(from).join(to), point.hi);
    }
  }

  // Section Controller shows one grid at a time in two of its tests, the Concentration Test as well as the Spatial Scanning Test.
  if (exam === "section-controller") {
    for (const list of [general, procedure, before]) {
      for (const point of list) {
        point.en = TWO_GRID_TESTS.reduce((text, [from, to]) => text.split(from).join(to), point.en);
        point.hi = TWO_GRID_TESTS.reduce((text, [from, to]) => text.split(from).join(to), point.hi);
      }
    }
  }

  return {
    title: {
      en: "GENERAL INSTRUCTIONS REGARDING APTITUDE TEST",
      hi: "अभिवृत्ति परीक्षण से सम्बंधित सामान्य निर्देश",
    },
    parts: [
      { heading: { en: "Instructions:", hi: "निर्देश:" }, points: general },
      { heading: { en: "Procedure for solving and answering the questions:", hi: "प्रश्नों को हल करने एवं उत्तर देने का तरीका:" }, points: procedure },
      { heading: { en: "Before you attempt these tests keep few important things in mind:", hi: "परीक्षण से पूर्व निम्न बातों का विशेष ध्यान रखें :" }, points: before },
    ],
    ready: {
      ask: {
        en: "Please tick the check box below to start the exam.",
        hi: "कृपया परीक्षण आरम्भ करने हेतु नीचे दिये चेक बाक्स को टिक करें।",
      },
      agree: {
        en: "I have read and understood the instructions and agree to adhere to them.",
        hi: "मैंने उक्त निर्देशों को ध्यानपूर्वक पढ़कर समझ लिया है तथा मैं उनका पूर्णतः पालन करने के लिए सहमत हूँ।",
      },
    },
  };
}
