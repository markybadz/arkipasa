// Question bank for ArkiPasa, the Architect Board Exam Reviewer.
// Each question: id, subject, difficulty ("easy" | "medium" | "hard"), topic, q (stem), choices (4 strings),
// answer (index of correct choice), solution, and optional area / syl / srcType. Missing difficulty = medium.
// Subjects follow the PRC Licensure Examination for Architects (ALE):
//   HTPP = History & Theory of Architecture, Principles of Planning & Architectural Practice (30%)
//   UBMT = Utilities, Structural Conceptualization, Building Materials & Technology (30%)
//   ADSP = Architectural Design and Site Planning (40%)
window.SUBJECTS = {
  HTPP: "History, Theory, Planning & Practice",
  UBMT: "Utilities, Structures & Building Technology",
  ADSP: "Architectural Design & Site Planning",
};

window.QUESTIONS = [];
