const DEFAULT_PROFILE = { firstName:"", lastName:"", preferredName:"", email:"", phone:"", address:"", city:"", state:"", postalCode:"", country:"", linkedin:"", website:"", workAuthorization:"", sponsorship:"", experienceEvidence:"", skills:"", projects:"" };
const form = document.querySelector("#profile");
const status = document.querySelector("#status");
const resumeName = document.querySelector("#resume-name");
const maxResumeBytes = 5 * 1024 * 1024;
let savedResume = null;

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

chrome.storage.local.get({ profile: DEFAULT_PROFILE, resume: null }).then(({ profile, resume }) => {
  savedResume = resume;
  Object.entries({ ...DEFAULT_PROFILE, ...profile }).forEach(([key, value]) => { if (form.elements[key]) form.elements[key].value = value; });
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
  await chrome.storage.local.set({ profile, resume: savedResume });
  form.elements.resume.value = "";
  showResume();
  status.textContent = "Saved.";
});
