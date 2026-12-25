export const DEFAULT_PROFILE = {
  firstName: "",
  middleName: "",
  lastName: "",
  preferredName: "",
  email: "",
  phone: "",
  address: "",
  city: "",
  state: "",
  postalCode: "",
  country: "",
  linkedin: "",
  website: "",
  workAuthorization: "",
  sponsorship: "",
  education: [],
  experienceEvidence: "",
  skills: "",
  projects: ""
};

export const educationFields = [
  ["institution", "School / institution"],
  ["degree", "Degree / qualification"],
  ["fieldOfStudy", "Field of study / major"],
  ["startDate", "Start date", "date"],
  ["endDate", "Graduation / expected graduation date", "date"],
  ["currentlyStudying", "Currently studying", "checkbox"],
  ["location", "School location"],
  ["gpa", "GPA / grade"],
  ["gpaScale", "GPA scale (e.g. out of 4.0)"],
  ["honors", "Honors", "textarea"],
  ["coursework", "Relevant coursework", "textarea"]
];
