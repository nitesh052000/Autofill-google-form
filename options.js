const DEFAULT_PROFILE = { firstName:"", middleName:"", lastName:"", preferredName:"", email:"", phone:"", address:"", city:"", state:"", postalCode:"", country:"", linkedin:"", website:"", workAuthorization:"", sponsorship:"", education:[], experienceEvidence:"", skills:"", projects:"" };
const form = document.querySelector("#profile");
const status = document.querySelector("#status");
const resumeName = document.querySelector("#resume-name");
const educationList = document.querySelector("#education-list");
const maxResumeBytes = 5 * 1024 * 1024;
let savedResume = null;
const educationFields = [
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

function showResume() {
  resumeName.textContent = savedResume ? `Saved: ${savedResume.name}` : "No resume saved.";
}

function readAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Could not read the resume."));
    reader.readAsDataURL(file);
  });
}

function addEducationEntry(education = {}) {
  const entry = document.createElement("section");
  entry.className = "education-entry";

  const header = document.createElement("div");
  header.className = "education-header";
  const heading = document.createElement("h3");
  heading.textContent = "Education";
  const remove = document.createElement("button");
  remove.type = "button";
  remove.className = "remove-education";
  remove.textContent = "Remove";
  remove.addEventListener("click", () => entry.remove());
  header.append(heading, remove);

  const fields = document.createElement("div");
  fields.className = "education-fields";
  educationFields.forEach(([key, title, type = "text"]) => {
    const label = document.createElement("label");
    const input = document.createElement(type === "textarea" ? "textarea" : "input");
    input.dataset.field = key;
    if (type === "checkbox") {
      input.type = "checkbox";
      input.checked = Boolean(education[key]);
      label.className = "checkbox-field";
      const caption = document.createElement("span");
      caption.textContent = title;
      label.append(input, caption);
    } else {
      if (type !== "textarea") input.type = type;
      label.append(document.createTextNode(title), input);
      input.value = education[key] || "";
    }
    fields.append(label);
  });

  entry.append(header, fields);
  educationList.append(entry);
}

function getEducationEntries() {
  return [...educationList.querySelectorAll(".education-entry")].map(entry => {
    const education = {};
    educationFields.forEach(([key, , type = "text"]) => {
      const input = entry.querySelector(`[data-field="${key}"]`);
      education[key] = type === "checkbox" ? input.checked : input.value.trim();
    });
    return education;
  }).filter(education => educationFields.some(([key, , type]) =>
    type === "checkbox" ? education[key] : education[key]
  ));
}

document.querySelector("#add-education").addEventListener("click", () => addEducationEntry());

chrome.storage.local.get({ profile: DEFAULT_PROFILE, resume: null }).then(({ profile, resume }) => {
  savedResume = resume;
  Object.entries({ ...DEFAULT_PROFILE, ...profile }).forEach(([key, value]) => { if (form.elements[key]) form.elements[key].value = value; });
  (Array.isArray(profile.education) ? profile.education : []).forEach(addEducationEntry);
  showResume();
});

document.querySelector("#remove-resume").addEventListener("click", async () => {
  savedResume = null;
  form.elements.resume.value = "";
  await chrome.storage.local.remove("resume");
  showResume();
  status.textContent = "Saved resume removed.";
});

form.addEventListener("submit", async event => {
  event.preventDefault();
  const resumeFile = form.elements.resume.files[0];
  if (resumeFile) {
    if (resumeFile.size > maxResumeBytes) { status.textContent = "Resume must be 5 MB or smaller."; return; }
    savedResume = { name: resumeFile.name, type: resumeFile.type, lastModified: resumeFile.lastModified, data: await readAsDataUrl(resumeFile) };
  }
  const profile = Object.fromEntries([...new FormData(form).entries()].filter(([key]) => key !== "resume"));
  profile.education = getEducationEntries();
  await chrome.storage.local.set({ profile, resume: savedResume });
  form.elements.resume.value = "";
  showResume();
  status.textContent = "Saved.";
});
