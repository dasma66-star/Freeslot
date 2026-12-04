/**
 * ============================================================================
 * FREESLOT — PROGRAMS & SUGGESTED COURSES (catalog.js)
 * ============================================================================
 * Used by sign-up to suggest courses for a program + level. Students can still
 * type any course code; these are only suggestions. Edit freely.
 * ============================================================================
 */
(function (global) {
  "use strict";

  const LEVELS = ["100", "200", "300", "400"];
  const SEMESTERS = ["1", "2"];

  const PROGRAMS = {
    "BSc Computer Science": {
      100: [["CSM 151", "Introduction to Computing"], ["CSM 153", "Programming Fundamentals"], ["MATH 151", "Algebra"], ["MATH 153", "Calculus I"], ["ENGL 157", "Communication Skills"], ["PHY 151", "General Physics"]],
      200: [["CSM 251", "Data Structures"], ["CSM 253", "Object-Oriented Programming"], ["CSM 255", "Discrete Mathematics"], ["CSM 257", "Digital Logic Design"], ["MATH 251", "Linear Algebra"], ["STAT 251", "Probability & Statistics"]],
      300: [["CSM 351", "Software Engineering"], ["CSM 353", "Operating Systems"], ["CSM 355", "Database Systems"], ["CSM 357", "Computer Networks"], ["CSM 359", "Web Technologies"], ["MATH 351", "Numerical Methods"]],
      400: [["CSM 451", "Artificial Intelligence"], ["CSM 453", "Compiler Design"], ["CSM 455", "Computer Security"], ["CSM 457", "Distributed Systems"], ["CSM 499", "Capstone Project"]],
    },
    "BSc Computer Engineering": {
      100: [["COE 151", "Basic Electronics"], ["COE 153", "Introduction to Programming"], ["MATH 151", "Algebra"], ["MATH 153", "Calculus I"], ["PHY 151", "General Physics"], ["ENGL 157", "Communication Skills"]],
      200: [["COE 251", "Digital Systems"], ["COE 253", "Circuit Theory"], ["COE 255", "Data Structures & Algorithms"], ["MATH 251", "Differential Equations"], ["COE 257", "Signals & Systems"]],
      300: [["COE 351", "Microprocessors"], ["COE 353", "Computer Architecture"], ["COE 355", "Embedded Systems"], ["COE 357", "Communication Systems"], ["COE 359", "Software Engineering"]],
      400: [["COE 451", "VLSI Design"], ["COE 453", "Robotics"], ["COE 455", "Computer Networks"], ["COE 499", "Final Year Project"]],
    },
    "BSc Information Technology": {
      100: [["IT 151", "IT Fundamentals"], ["IT 153", "Introduction to Programming"], ["MATH 155", "Mathematics for IT"], ["ENGL 157", "Communication Skills"], ["IT 155", "Office Productivity Tools"]],
      200: [["IT 251", "Web Design"], ["IT 253", "Database Fundamentals"], ["IT 255", "Systems Analysis & Design"], ["IT 257", "Networking Essentials"], ["STAT 251", "Probability & Statistics"]],
      300: [["IT 351", "Mobile App Development"], ["IT 353", "Information Security"], ["IT 355", "Cloud Computing"], ["IT 357", "Human–Computer Interaction"], ["IT 359", "Project Management"]],
      400: [["IT 451", "Enterprise Systems"], ["IT 453", "Data Analytics"], ["IT 455", "IT Governance"], ["IT 499", "Capstone Project"]],
    },
    "BSc Mathematics": {
      100: [["MATH 151", "Algebra"], ["MATH 153", "Calculus I"], ["MATH 155", "Logic & Set Theory"], ["CSM 153", "Programming Fundamentals"], ["ENGL 157", "Communication Skills"]],
      200: [["MATH 251", "Linear Algebra"], ["MATH 253", "Calculus II"], ["MATH 255", "Differential Equations"], ["STAT 251", "Probability & Statistics"]],
      300: [["MATH 351", "Numerical Methods"], ["MATH 353", "Real Analysis"], ["MATH 355", "Abstract Algebra"], ["MATH 357", "Operations Research"]],
      400: [["MATH 451", "Complex Analysis"], ["MATH 453", "Topology"], ["MATH 455", "Mathematical Modelling"], ["MATH 499", "Project"]],
    },
    "BSc Business Administration": {
      100: [["BAC 151", "Principles of Management"], ["BAC 153", "Introduction to Accounting"], ["ECON 151", "Microeconomics"], ["ENGL 157", "Communication Skills"]],
      200: [["BAC 251", "Organisational Behaviour"], ["BAC 253", "Business Statistics"], ["BAC 255", "Marketing Principles"], ["ECON 251", "Macroeconomics"]],
      300: [["BAC 351", "Financial Management"], ["BAC 353", "Human Resource Management"], ["BAC 355", "Business Law"], ["BAC 357", "Operations Management"]],
      400: [["BAC 451", "Strategic Management"], ["BAC 453", "Entrepreneurship"], ["BAC 455", "International Business"], ["BAC 499", "Research Project"]],
    },
    "Other programme": {},
  };

  function suggestedCourses(program, level) {
    const byLevel = PROGRAMS[program] || {};
    return (byLevel[level] || []).map(([code, name]) => ({ code, name }));
  }

  global.FreeSlotCatalog = {
    LEVELS,
    SEMESTERS,
    PROGRAMS: Object.keys(PROGRAMS),
    MAX_COURSES: 10,
    suggestedCourses,
  };
})(window);
