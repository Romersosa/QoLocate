/**
 * QoLocate — evaluation form builder
 * =================================================================
 * Builds the Google Forms for the evaluation phase, laid out in the
 * scenario-driven style used by the HAIN questionnaires:
 *
 *   Intro page -> Participant Consent -> Tester Information ->
 *   SCENARIO 1..n (instructions, completion status, Likert grid,
 *   problems, screenshot) -> Overall Evaluation -> Comments
 *
 *   Form A  QoLocate Expert QA Questionnaire (Alpha) ..... 5-8 evaluators
 *   Form B  QoLocate User Acceptance Questionnaire (Beta)  30-50 testers
 *   Form C  Task Completion Record ....................... researcher-filled
 *
 * HOW TO RUN
 *   1. Go to script.google.com and start a new project.
 *   2. Delete the placeholder code, paste this whole file in, and save.
 *   3. Pick createAllForms from the function dropdown and press Run.
 *   4. Approve the authorisation prompt the first time.
 *   5. Open the Execution log for the edit links.
 *
 * TWO THINGS THE SCRIPT CANNOT DO — you must finish them by hand:
 *
 *   1. FILE UPLOAD QUESTIONS. Apps Script cannot create them. Each scenario
 *      ends with a placeholder header reading "ADD FILE UPLOAD QUESTION HERE".
 *      In the Forms editor, add a File upload question below it (allow up to
 *      5 files, 10 MB each), then delete the placeholder.
 *
 *   2. THEME COLOUR. Also not scriptable. Open the palette icon in the editor
 *      and set the colour. QoLocate's own accent is #1565C0.
 *
 * Scenario wording follows the five tasks in the manuscript (paragraphs
 * 309-313). The Overall Evaluation grids carry the study's instruments:
 * SUS and TAM on the beta form, ISO 25010:2023 / 25059:2023 on the expert
 * form. SUS items are Brooke (1996) and must not be reworded.
 */


/* ---------------- scales ----------------
 * Grid columns are bare numbers, with the anchors given in the question's
 * description — the same way the reference forms do it. That also means the
 * response sheet holds plain numbers you can average directly.
 */
var SCALE5 = ['1', '2', '3', '4', '5'];
var SCALE4 = ['1', '2', '3', '4'];

var LEGEND5 = '1 – Strongly Disagree\n2 – Disagree\n3 – Neutral\n' +
              '4 – Agree\n5 – Strongly Agree';
var LEGEND4 = '1 – Strongly Disagree\n2 – Disagree\n3 – Agree\n' +
              '4 – Strongly Agree';

// The QA questionnaire presents its scale in descending order, 4 first.
var SCALE_QA = ['4', '3', '2', '1'];
var LEGEND_QA = '4 – Strongly Agree\n3 – Agree\n2 – Disagree\n1 – Strongly Disagree';

var GRID_PROMPT = 'For each statement, select the response that best ' +
                  'represents your experience.';

// Put your names and contact details here before sending either form out.
var RESEARCHERS = 'John Paul P. Castillo, Kyle Jocas Del Fonso, ' +
                  'Matthew N. Espidol, and Romer Gian J. Sosa';
var CONTACT = 'REPLACE-WITH-YOUR-CONTACT-EMAIL';


/** Runs all three builders. */
function createAllForms() {
  createExpertForm();
  createBetaTesterForm();
  createTaskCompletionForm();
}


/* ================================================================
 * FORM A — Expert Quality Assurance (Alpha), 5-8 evaluators
 * ================================================================ */
function createExpertForm() {
  var form = FormApp.create('QoLocate Expert Quality Assurance Testing Questionnaire (Alpha)');

  form.setDescription(
    'We are fourth-year Computer Science students conducting Expert Quality ' +
    'Assurance Testing for our thesis project, QoLocate.\n\n' +
    'QoLocate is a cross-platform mobile application that computes a ' +
    'seven-domain Quality of Life Index for the 17 cities and municipalities of ' +
    'Metro Manila using open government data, and uses a large language model to ' +
    'explain those scores in plain language.\n\n' +
    'Thank you for agreeing to evaluate the system. This questionnaire asks you ' +
    'to work through six guided scenarios. For each scenario you will perform a ' +
    'task in the application, indicate whether you were able to complete it, and ' +
    'answer a short set of evaluation questions. A final section asks you to ' +
    'assess the system against ISO/IEC 25010:2023 and ISO/IEC 25059:2023.\n\n' +
    'Please answer based on your actual experience using QoLocate.');

  form.setProgressBar(true);
  form.setShuffleQuestions(false);
  form.setAllowResponseEdits(true);
  form.setConfirmationMessage(
    'Thank you for your evaluation of QoLocate. Your responses have been recorded.');

  // --- Participant consent -----------------------------------------
  form.addPageBreakItem().setTitle('Participant Consent');

  form.addSectionHeaderItem().setHelpText(
    'By participating in this Alpha Testing, you understand that your responses ' +
    'will be used for academic research and system evaluation purposes.\n\n' +
    'Expert evaluators are identified by name so that the evaluation panel can ' +
    'be described in the study. Participation is voluntary, and you may choose ' +
    'not to continue with the testing.\n\n' +
    'Researchers: ' + RESEARCHERS + '. Contact: ' + CONTACT);

  var consent = form.addMultipleChoiceItem()
    .setTitle('Do you agree to participate in the QoLocate Expert Quality ' +
              'Assurance Testing?')
    .setRequired(true);

  // --- Evaluator information ---------------------------------------
  form.addPageBreakItem().setTitle('Evaluator Information');

  form.addTextItem()
    .setTitle('Please enter the Evaluator ID assigned to you.')
    .setRequired(true);

  form.addTextItem().setTitle('Please enter your name.').setRequired(true);

  // --- Respondent profile (questionnaire page 1) ---------------------
  form.addPageBreakItem()
    .setTitle('Respondent Profile')
    .setHelpText('Please select the answer that best represents you.');

  form.addMultipleChoiceItem()
    .setTitle('What is your role?')
    .setChoiceValues(['Student', 'Employee / Professional', 'Business Owner'])
    .showOtherOption(true)
    .setRequired(true);

  form.addMultipleChoiceItem()
    .setTitle('What is your connection to Metro Manila?')
    .setChoiceValues(['Resident', 'Working in Metro Manila', 'Planning to relocate'])
    .showOtherOption(true)
    .setRequired(true);

  form.addMultipleChoiceItem()
    .setTitle('Have you used an application to compare or search for information ' +
              'about cities before?')
    .setChoiceValues(['Yes', 'No'])
    .setRequired(true);

  form.addMultipleChoiceItem()
    .setTitle('How familiar are you with quality-of-life information about Metro ' +
              'Manila cities?')
    .setChoiceValues(['Not Familiar', 'Slightly Familiar', 'Familiar', 'Very Familiar'])
    .setRequired(true);

  // --- ISO-based survey: system quality (items 1-22) ------------------
  form.addPageBreakItem()
    .setTitle('QoLocate Evaluation Questionnaire')
    .setHelpText('Check the answer that best represents your experience.\n\n' +
                 LEGEND_QA);

  isoGrid(form, 'Functional Suitability', [
    'QoLocate provides the functions I need to assess the quality of life of a city.',
    'QoLocate displays the quality of life scores correctly and clearly.',
    'The domain scores and overall QoLI score are easy to understand.',
    'The city comparison feature provides the information I need to compare two cities.']);

  // The source document heads items 5-8 "Functional suitability" a second time,
  // but every item is about response time. Titled here as intended.
  isoGrid(form, 'Performance Efficiency', [
    'QoLocate responds within an acceptable amount of time.',
    'The city scores and information load within an acceptable amount of time.',
    'The map and visual information load without excessive delay.',
    'The AI-generated insights are provided within an acceptable amount of time.']);

  isoGrid(form, 'Usability / Interaction Capability', [
    'QoLocate is easy to use.',
    'I can easily navigate through QoLocate.',
    'The buttons, menus, labels, and other controls are easy to understand.',
    'I can easily find the quality-of-life information I need.',
    // Item 13 is truncated in the source PDF ("The information presented
    // understand."). Reconstructed here — confirm the intended wording.
    'The information presented is easy to understand.',
    'I can easily compare the quality of life of two cities.']);

  isoGrid(form, 'Reliability', [
    'QoLocate works properly without unexpected crashes or errors.',
    'QoLocate provides consistent results when I use the same information again.',
    'The main features of QoLocate work as expected.']);

  isoGrid(form, 'Security', [
    'I feel that my account information is protected when using QoLocate.',
    'I feel safe providing the information required by QoLocate.',
    // Items 19 and 20 are word-for-word identical in the source PDF.
    // Reconstructed here so the two do not collide — confirm or replace.
    'I am confident that the information I provide to QoLocate is not shared ' +
      'with others.']);

  isoGrid(form, 'Portability', [
    'QoLocate works properly on my mobile device.',
    'The application displays its features properly on my device.']);

  // --- ISO-based survey: AI quality (items 23-32) ---------------------
  form.addPageBreakItem()
    .setTitle('AI-Generated Information')
    .setHelpText('Check the answer that best represents your experience.\n\n' +
                 LEGEND_QA);

  isoGrid(form, 'AI Correctness', [
    'The AI-generated explanations are consistent with the quality-of-life ' +
      'information shown by QoLocate.',
    'The AI-generated explanations provide information that I can understand and trust.',
    'The AI-generated comparison between cities matches the scores and information ' +
      'presented by the application.']);

  isoGrid(form, 'AI Explainability', [
    'The AI explanations clearly explain why a city received its quality-of-life score.',
    'The AI-generated information is presented in a way that is easy to understand.',
    'The SHAP-based chart helps me understand which quality-of-life domains affect ' +
      'the overall score.',
    'QoLocate makes it clear how different domains contribute to a city quality-of-life ' +
      'score.']);

  isoGrid(form, 'AI Fairness', [
    'QoLocate evaluates cities using the same quality-of-life criteria.',
    'The city scores are presented fairly without favoring a particular city.',
    'The AI-generated explanations treat the cities being compared fairly.']);

  // --- Overall effectiveness (items 33-35) ----------------------------
  form.addPageBreakItem()
    .setTitle('Overall Effectiveness')
    .setHelpText(LEGEND_QA);

  isoGrid(form, 'Overall Effectiveness', [
    'QoLocate helps me understand the quality of life of different Metro Manila cities.',
    'QoLocate helps me make better-informed decisions when comparing cities.',
    'I would recommend QoLocate to people who want to compare quality-of-life ' +
      'conditions in Metro Manila.']);

  // --- Open-ended questions (questionnaire page 10) -------------------
  var openEnded = form.addPageBreakItem()
    .setTitle('Open-Ended Questions')
    .setHelpText('Now please answer the following questions in the form of a ' +
                 'sentence or short essay.');

  form.addParagraphTextItem()
    .setTitle('What did you like most about QoLocate?')
    .setRequired(true);

  form.addParagraphTextItem()
    .setTitle('What difficulty or problem did you encounter while using the application?')
    .setRequired(true);

  form.addParagraphTextItem()
    .setTitle('What would you suggest improving in QoLocate?')
    .setRequired(true);

  var declined = form.addPageBreakItem()
    .setTitle('Thank you for your time')
    .setHelpText('No further information is needed.');

  openEnded.setGoToPage(FormApp.PageNavigationType.SUBMIT);
  consent.setChoices([
    consent.createChoice('Yes, I agree to participate.',
                         FormApp.PageNavigationType.CONTINUE),
    consent.createChoice('No, I do not agree to participate.', declined)]);

  var sheet = linkSheet(form, 'QoLocate Expert QA');
  logForm('FORM A — Expert QA (Alpha)', form, sheet);
  return form;
}


function createBetaTesterForm() {
  var form = FormApp.create('QoLocate User Acceptance Testing Questionnaire (Beta)');

  form.setDescription(
    'We are fourth-year Computer Science students currently conducting User ' +
    'Acceptance Testing (UAT) for our thesis project, QoLocate.\n\n' +
    'QoLocate is a mobile application that estimates and compares quality-of-life ' +
    'conditions across the 17 cities and municipalities of Metro Manila. It aims ' +
    'to help residents understand how cities differ on housing, income, health, ' +
    'urban development, education, environment and cost of living, and to make ' +
    'decisions about where to live or work better informed.\n\n' +
    'Thank you for participating in the User Acceptance Testing of QoLocate.\n\n' +
    'This testing aims to evaluate the functionality, usability, and overall user ' +
    'experience of QoLocate through five guided scenarios. For each scenario you ' +
    'will be asked to perform a task using the application, indicate whether you ' +
    'were able to complete it, and answer a few evaluation questions.\n\n' +
    'Please follow the given instructions for each scenario and answer based on ' +
    'your actual experience while using QoLocate. There are no right or wrong ' +
    'answers. Your honest feedback will help us determine what features work well ' +
    'and what areas may need improvement.\n\n' +
    'Once again, thank you for your time and for helping us out.');

  form.setProgressBar(true);
  form.setShuffleQuestions(false);
  form.setConfirmationMessage(
    'Thank you. Your responses have been recorded and will be used only for this ' +
    'academic research.');

  collectEmail(form);

  // --- Participant consent -----------------------------------------
  form.addPageBreakItem().setTitle('Participant Consent');

  form.addSectionHeaderItem().setHelpText(
    'By participating in this UAT, you understand that your responses will be ' +
    'used for academic research and system evaluation purposes.\n\n' +
    'Your responses will be kept confidential and will only be used for the ' +
    'purposes stated above. No response will be attributed to you by name in any ' +
    'published output. Participation is voluntary, and you may choose not to ' +
    'continue with the testing.\n\n' +
    'Researchers: ' + RESEARCHERS + '. Contact: ' + CONTACT);

  var consent = form.addMultipleChoiceItem()
    .setTitle('Do you agree to participate in the QoLocate User Acceptance Testing?')
    .setRequired(true);

  var ageCheck = form.addMultipleChoiceItem()
    .setTitle('Are you 18 years of age or older?')
    .setRequired(true);

  // --- Tester information -------------------------------------------
  form.addPageBreakItem().setTitle('Tester Information');

  form.addMultipleChoiceItem()
    .setTitle('Device Used')
    .setChoiceValues(['Android', 'iPhone'])
    .setRequired(true);

  form.addTextItem()
    .setTitle('Please enter the Participant ID assigned to you.')
    .setRequired(true);

  form.addTextItem().setTitle('Please enter your name.').setRequired(true);

  form.addMultipleChoiceItem()
    .setTitle('Age group')
    .setChoiceValues(['18-24', '25-34', '35-44', '45-54', '55 and above'])
    .setRequired(true);

  form.addListItem()
    .setTitle('Which Metro Manila city or municipality do you currently live in?')
    .setChoiceValues([
      'Caloocan', 'Las Piñas', 'Makati', 'Malabon', 'Mandaluyong', 'Manila',
      'Marikina', 'Muntinlupa', 'Navotas', 'Parañaque', 'Pasay', 'Pasig',
      'Pateros', 'Quezon City', 'San Juan', 'Taguig', 'Valenzuela',
      'Outside Metro Manila'])
    .setRequired(true);

  form.addMultipleChoiceItem()
    .setTitle('What group do you belong to?')
    .setChoiceValues([
      'Renting in Metro Manila',
      'Homeowner in Metro Manila',
      'Working in Metro Manila',
      'Student',
      'Planning to relocate within Metro Manila'])
    .setRequired(true);

  // --- Scenarios ----------------------------------------------------
  addScenarios(form, SCALE5, LEGEND5, betaScenarios());

  // --- Overall evaluation: SUS then TAM ------------------------------
  form.addPageBreakItem().setTitle('Overall QoLocate Evaluation');

  form.addGridItem()
    .setTitle('Please rate your overall experience using QoLocate, based only on ' +
              'the features and tasks you experienced during this session.')
    .setHelpText(LEGEND5)
    .setRows([
      'I think that I would like to use QoLocate frequently.',
      'I found QoLocate unnecessarily complex.',
      'I thought QoLocate was easy to use.',
      'I think that I would need the support of a technical person to use QoLocate.',
      'I found the various functions in QoLocate were well integrated.',
      'I thought there was too much inconsistency in QoLocate.',
      'I would imagine that most people would learn to use QoLocate very quickly.',
      'I found QoLocate very cumbersome to use.',
      'I felt very confident using QoLocate.',
      'I needed to learn a lot of things before I could get going with QoLocate.'])
    .setColumns(SCALE5)
    .setRequired(true);

  form.addPageBreakItem()
    .setTitle('Usefulness and Intention to Use')
    .setHelpText('Please note that this section uses a four-point scale. There is ' +
                 'no neutral option, so choose the side you lean toward.');

  form.addGridItem()
    .setTitle('How useful did you find QoLocate?')
    .setHelpText(LEGEND4)
    .setRows([
      'Using QoLocate would help me assess quality-of-life conditions in Metro ' +
        'Manila cities more effectively.',
      'Using QoLocate would make it easier to compare cities when making a housing ' +
        'or relocation decision.',
      'QoLocate gives me information that is useful for deciding where to live or work.',
      'Overall, I find QoLocate useful for understanding quality of life in Metro Manila.'])
    .setColumns(SCALE4)
    .setRequired(true);

  form.addGridItem()
    .setTitle('How easy was QoLocate to use?')
    .setHelpText(LEGEND4)
    .setRows([
      'Learning to use QoLocate was easy for me.',
      'I find it easy to get QoLocate to do what I want it to do.',
      'The scores and charts in QoLocate are clear and understandable to me.',
      'Overall, I find QoLocate easy to use.'])
    .setColumns(SCALE4)
    .setRequired(true);

  form.addGridItem()
    .setTitle('Would you use QoLocate again?')
    .setHelpText(LEGEND4)
    .setRows([
      'I intend to use QoLocate if it becomes publicly available.',
      'I would use QoLocate again the next time I need to compare Metro Manila cities.',
      'I would recommend QoLocate to friends or family who are deciding where to live.'])
    .setColumns(SCALE4)
    .setRequired(true);

  // --- Closing -------------------------------------------------------
  var comments = form.addPageBreakItem().setTitle('Comments and Suggestions');

  form.addParagraphTextItem()
    .setTitle('What did you find most useful about QoLocate?');

  form.addParagraphTextItem()
    .setTitle('What did you find confusing, frustrating, or difficult?');

  form.addParagraphTextItem().setTitle('Comments and Suggestions');

  var ineligible = form.addPageBreakItem()
    .setTitle('Thank you for your time')
    .setHelpText('Based on your responses you are not eligible for this round of ' +
                 'testing, and no further information is needed.');

  comments.setGoToPage(FormApp.PageNavigationType.SUBMIT);

  consent.setChoices([
    consent.createChoice('Yes, I agree to participate.',
                         FormApp.PageNavigationType.CONTINUE),
    consent.createChoice('No, I do not agree to participate.', ineligible)]);

  ageCheck.setChoices([
    ageCheck.createChoice('Yes', FormApp.PageNavigationType.CONTINUE),
    ageCheck.createChoice('No', ineligible)]);

  var sheet = linkSheet(form, 'QoLocate Beta UAT');
  logForm('FORM B — User Acceptance (Beta)', form, sheet);
  return form;
}


/* ================================================================
 * Scenario content
 * ================================================================ */

/** The five manuscript tasks, worded for general users. */
function betaScenarios() {
  return [
    {
      title: 'SCENARIO 1: Account Creation and Email Verification',
      instructions:
        'Please create an account using your email address and password. Verify ' +
        'your email using the one-time password (OTP) sent to you, then log in to ' +
        'reach the main screen.',
      completion: 'Were you able to successfully create an account, verify your ' +
                  'email, and log in?',
      statements: [
        'The account registration process was easy to understand.',
        'The information required during registration was easy to provide.',
        'The password requirements were clearly explained.',
        'The email verification process was easy to complete.',
        'Logging in after verification was easy to complete.',
        'I was able to reach the main screen after logging in.']
    },
    {
      title: 'SCENARIO 2: Profile Setup and City Recommendation',
      instructions:
        'Please complete the onboarding questions about yourself, your household, ' +
        'your workplace, and the aspects of quality of life that matter most to ' +
        'you. Then review the cities the application recommends for you.',
      completion: 'Were you able to complete the profile setup and receive a city ' +
                  'recommendation?',
      statements: [
        'The onboarding questions were easy to understand.',
        'The number of steps in the onboarding process felt reasonable.',
        'It was clear why the application was asking for this information.',
        'The recommended cities were displayed clearly.',
        'The recommendations reflected the preferences I selected.',
        'The reason given for each recommendation was easy to understand.']
    },
    {
      title: 'SCENARIO 3: Browse City Scores and Domain Breakdown',
      instructions:
        'Please browse the list of Metro Manila cities and their quality-of-life ' +
        'scores. Open one city, then review its seven domain scores and the chart ' +
        'showing which domains most affect its overall score.',
      completion: 'Were you able to browse the city scores and open the domain ' +
                  'breakdown of a city?',
      statements: [
        'Finding the list of cities was easy.',
        'The city scores were displayed clearly.',
        'The meaning of each score label was clear to me.',
        'The seven domain scores were easy to understand.',
        'The chart showing which domains affect the score was easy to understand.',
        'I could find where the data behind the scores came from.']
    },
    {
      title: 'SCENARIO 4: Compare Two Cities',
      instructions:
        'Please use the comparison feature to compare two Metro Manila cities side ' +
        'by side. Review the domain-by-domain comparison and read the written ' +
        'comparison the application generates.',
      completion: 'Were you able to successfully compare two cities?',
      statements: [
        'Finding the comparison feature was easy.',
        'Selecting two cities to compare was easy.',
        'The side-by-side comparison was displayed clearly.',
        'The written comparison was easy to understand.',
        'The comparison helped me see the differences between the two cities.']
    },
    {
      title: 'SCENARIO 5: Generate an Explanation of a City Score',
      instructions:
        'Please open a city of your choice and view the explanation of its ' +
        'quality-of-life score, together with the chart showing which domains ' +
        'contributed most to that score.',
      completion: 'Were you able to view the explanation and the contribution chart?',
      statements: [
        'Viewing the explanation was easy.',
        'The explanation appeared within a reasonable amount of time.',
        'The explanation was written in language I could understand.',
        'The explanation matched the scores shown on the screen.',
        'The explanation helped me understand the quality of life in that city.']
    }
  ];
}

/* ================================================================
 * FORM C — Task Completion Record (researcher-filled)
 * ================================================================ */
function createTaskCompletionForm() {
  var form = FormApp.create('QoLocate — Task Completion Record (researcher use)');

  form.setDescription(
    'FOR RESEARCHER USE ONLY. One response per participant, filled in by the ' +
    'observer during the session. Do not give this form to participants.\n\n' +
    'The participant\'s own form captures whether they felt they completed each ' +
    'task. This form captures what you observed: timing, errors, and whether the ' +
    'task was genuinely completed without assistance.');

  form.setProgressBar(true);
  form.setConfirmationMessage('Session recorded.');

  form.addTextItem()
    .setTitle('Participant ID')
    .setHelpText('Must match the ID on the participant\'s own form exactly — this ' +
                 'is what joins the two datasets.')
    .setRequired(true);

  form.addDateItem().setTitle('Session date').setRequired(true);
  form.addTextItem().setTitle('Observer name').setRequired(true);

  form.addMultipleChoiceItem()
    .setTitle('Device used')
    .setChoiceValues(['Android', 'iPhone'])
    .setRequired(true);

  var nonNegative = FormApp.createTextValidation()
    .setHelpText('Enter a whole number, 0 or more.')
    .requireNumberGreaterThanOrEqualTo(0)
    .build();

  var scenarios = betaScenarios();
  for (var i = 0; i < scenarios.length; i++) {
    var n = i + 1;
    form.addPageBreakItem().setTitle(scenarios[i].title);

    form.addMultipleChoiceItem()
      .setTitle('Task ' + n + ' — completed without assistance?')
      .setChoiceValues(['Yes', 'No'])
      .setRequired(true);

    form.addTextItem()
      .setTitle('Task ' + n + ' — time on task (seconds)')
      .setValidation(nonNegative)
      .setRequired(true);

    form.addTextItem()
      .setTitle('Task ' + n + ' — number of errors')
      .setHelpText('Incorrect interactions before completion.')
      .setValidation(nonNegative)
      .setRequired(true);

    form.addTextItem()
      .setTitle('Task ' + n + ' — number of critical errors')
      .setHelpText('An error is critical when the participant cannot complete the ' +
                   'task without help, or completes it believing a wrong outcome ' +
                   'is correct. Agree this definition as a team before the first ' +
                   'session.')
      .setValidation(nonNegative)
      .setRequired(true);

    form.addParagraphTextItem().setTitle('Task ' + n + ' — observer notes');
  }

  var sheet = linkSheet(form, 'QoLocate Task Completion');
  logForm('FORM C — Task Completion', form, sheet);
  return form;
}


/* ================================================================
 * helpers
 * ================================================================ */

/** One characteristic block of the QA questionnaire: a titled 4-3-2-1 grid. */
function isoGrid(form, characteristic, statements) {
  form.addGridItem()
    .setTitle(characteristic)
    .setRows(statements)
    .setColumns(SCALE_QA)
    .setRequired(true);
}


/**
 * Adds one page per scenario, each following the same shape:
 * instructions, completion status, Likert grid, problems, screenshot slot.
 */
function addScenarios(form, columns, legend, scenarios) {
  for (var i = 0; i < scenarios.length; i++) {
    var s = scenarios[i];

    form.addPageBreakItem().setTitle(s.title);

    form.addSectionHeaderItem()
      .setTitle('Task Instructions')
      .setHelpText(s.instructions);

    form.addMultipleChoiceItem()
      .setTitle(s.completion)
      .setChoiceValues([
        'Yes, successfully completed',
        'Partially completed',
        'No, unable to complete'])
      .setRequired(true);

    form.addGridItem()
      .setTitle(GRID_PROMPT)
      .setHelpText(legend)
      .setRows(s.statements)
      .setColumns(columns)
      .setRequired(true);

    form.addTextItem()
      .setTitle('Did you encounter any problems while completing this task?');

    // Apps Script cannot create file upload questions. Replace this placeholder
    // with a File upload question in the editor, then delete the placeholder.
    form.addSectionHeaderItem()
      .setTitle('>>> ADD FILE UPLOAD QUESTION HERE, THEN DELETE THIS BLOCK <<<')
      .setHelpText(
        'Add a File upload question titled: "If you encountered any problems, ' +
        'please upload a screenshot to help us identify and improve the issue." ' +
        'Allow up to 5 files, 10 MB each. Then delete this placeholder.');
  }
}


/**
 * Turns on email collection. File upload questions require it anyway, and
 * newer accounts use setEmailCollectionType in place of setCollectEmail.
 */
function collectEmail(form) {
  try {
    form.setEmailCollectionType(FormApp.EmailCollectionType.RESPONDER_INPUT);
  } catch (e) {
    try {
      form.setCollectEmail(true);
    } catch (e2) {
      Logger.log('Could not enable email collection automatically — turn it on ' +
                 'in Settings > Responses.');
    }
  }
}


/**
 * Creates a response spreadsheet and attaches it. This has to happen before the
 * first response arrives: attaching a sheet later does not backfill responses
 * submitted while none was linked.
 */
function linkSheet(form, name) {
  var sheet = SpreadsheetApp.create(name + ' (responses)');
  form.setDestination(FormApp.DestinationType.SPREADSHEET, sheet.getId());
  return sheet;
}


function logForm(label, form, sheet) {
  Logger.log(label);
  Logger.log('  edit:  ' + form.getEditUrl());
  Logger.log('  share: ' + form.getPublishedUrl());
  if (sheet) {
    Logger.log('  sheet: ' + sheet.getUrl());
  }
  Logger.log('');
}
