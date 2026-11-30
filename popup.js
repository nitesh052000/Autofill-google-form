const DEFAULT_PROFILE = { firstName: "", lastName: "", preferredName: "", email: "", phone: "", address: "", city: "", state: "", postalCode: "", country: "", linkedin: "", website: "", workAuthorization: "", sponsorship: "", experienceEvidence: "", skills: "", projects: "" };
let suggestions = [];
const scanButton = document.querySelector("#scan");
const applyButton = document.querySelector("#apply");
const aiButton = document.querySelector("#ai");
const results = document.querySelector("#results");
const status = document.querySelector("#status");

const norm = value => (value || "").toLowerCase().replace(/[^a-z0-9]/g, "");
function profileValue(question, profile) {
  const raw = `${question.label} ${question.name} ${question.placeholder}`.toLowerCase();
  const label = norm(raw);
  const fullName = [profile.firstName, profile.lastName].filter(Boolean).join(" ");
  const hasFirst = /\b(first|given)\s*name\b|\bforename\b/.test(raw);
  const hasLast = /\b(last|family)\s*name\b|\bsurname\b/.test(raw);
  const combined = /\b(first|given)\s*(?:and|&|\/)\s*(last|family)\s+name\b/.test(raw);
  if (combined || (hasFirst && hasLast)) return fullName;
  const rules = [
    [["firstname", "givenname", "forename"], profile.firstName], [["lastname", "surname", "familyname"], profile.lastName],
    [["preferredname", "nickname"], profile.preferredName], [["fullname", "legalname"], fullName], [["email", "emailaddress"], profile.email],
    [["phone", "mobile", "telephone", "phonenumber"], profile.phone], [["linkedin"], profile.linkedin], [["portfolio", "website", "personalurl"], profile.website],
    [["addressline1", "streetaddress", "address"], profile.address], [["city", "town"], profile.city], [["state", "province", "region"], profile.state],
    [["postalcode", "zipcode", "pincode"], profile.postalCode], [["country"], profile.country], [["workauthorization", "authorizedtowork"], profile.workAuthorization],
    [["sponsorship", "visasponsorship"], profile.sponsorship], [["name"], fullName]
  ];
  return rules.find(([aliases, value]) => value && aliases.some(alias => label.includes(alias)))?.[1] || "";
}

async function page(message) {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id || !tab.url?.startsWith("http")) throw new Error("Open a job application website first.");
  await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["content.js"] });
  return chrome.tabs.sendMessage(tab.id, message);
}

function render() {
  results.textContent = "";
  suggestions.forEach(item => {
    const card = document.createElement("div");
    const check = document.createElement("input");
    const label = document.createElement("label");
    card.className = "answer";
    check.type = "checkbox";
    check.checked = item.selected;
    label.append(check, ` ${item.label || "Unlabelled field"}`);
    check.onchange = () => item.selected = check.checked;
    let input;
    if (item.control === "radio") {
      input = document.createElement("select");
      input.add(new Option("Choose an option", ""));
      (item.choices || []).forEach(choice => input.add(new Option(choice.value, choice.value)));
      input.value = item.value || "";
      input.onchange = () => { item.value = input.value; item.selected = Boolean(item.value); check.checked = item.selected; };
    } else if (item.control === "file") {
      input = document.createElement("input");
      input.type = "text";
      input.readOnly = true;
      input.value = item.file ? `Profile resume: ${item.file.name}` : "No resume saved in profile";
      input.title = item.file ? "This file will be attached when you choose Fill selected answers." : "Add a resume in Edit my profile.";
    } else {
      input = document.createElement("input");
      input.type = "text";
      input.value = item.value;
      input.oninput = () => item.value = input.value;
    }
    card.append(label, input);
    results.append(card);
  });
  results.classList.toggle("hidden", !suggestions.length);
  applyButton.classList.toggle("hidden", !suggestions.length);
  aiButton.classList.toggle("hidden", !suggestions.length);
}

scanButton.onclick = async () => {
  status.textContent = "Scanning fields...";
  scanButton.disabled = true;
  try {
    const [stored, questions] = await Promise.all([chrome.storage.local.get({ profile: DEFAULT_PROFILE, resume: null }), page({ type: "SCAN_FIELDS" })]);
    suggestions = questions.map(question => {
      const value = question.control === "radio" || question.control === "file" ? "" : profileValue(question, { ...DEFAULT_PROFILE, ...stored.profile });
      const file = question.control === "file" ? stored.resume : null;
      return { ...question, value, file, selected: question.control === "file" ? Boolean(file) : Boolean(value) };
    });
    render();
    const direct = suggestions.filter(item => item.value || (item.control === "file" && item.file)).length;
    const radios = suggestions.filter(item => item.control === "radio").length;
    status.textContent = `${direct} profile matches ready.${radios ? ` ${radios} choice question(s) need review.` : ""}`;
  } catch (error) { status.textContent = error.message || "Could not scan this page."; }
  finally { scanButton.disabled = false; }
};

applyButton.onclick = async () => {
  try {
    const result = await page({ type: "FILL_FIELDS", answers: suggestions.filter(item => item.selected && (item.control === "file" ? item.file : item.value.trim())) });
    status.textContent = `Filled ${result.filled} field(s). ${result.skipped ? `${result.skipped} skipped.` : ""}`;
  } catch (error) { status.textContent = error.message || "Could not fill fields."; }
};

function isSensitiveQuestion(question) {
  return /race|ethnic|gender|disability|veteran|religion|date of birth|age|citizen|social security|government id/i.test(question.label || "");
}

aiButton.onclick = async () => {
  const unanswered = suggestions.filter(item => !item.value && !isSensitiveQuestion(item));
  if (!unanswered.length) { status.textContent = "There are no eligible unanswered fields for AI."; return; }
  aiButton.disabled = true;
  status.textContent = "Requesting grounded AI suggestions...";
  try {
    const { profile } = await chrome.storage.local.get({ profile: DEFAULT_PROFILE });
    const response = await fetch("http://127.0.0.1:8787/suggest", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        questions: unanswered.map(({ id, label, control, choices }) => ({ id, label, control, choices: (choices || []).map(choice => choice.value) })),
        profile: {
          experienceEvidence: profile.experienceEvidence || "",
          skills: profile.skills || "",
          projects: profile.projects || ""
        }
      })
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "AI service failed.");
    for (const answer of result.suggestions || []) {
      const field = suggestions.find(item => item.id === answer.id);
      if (!field || answer.status !== "ready" || typeof answer.answer !== "string" || !answer.answer.trim()) continue;
      if (field.control === "radio") {
        const allowed = field.choices.find(choice => choice.value.trim().toLowerCase() === answer.answer.trim().toLowerCase());
        if (!allowed) continue;
        field.value = allowed.value;
      } else field.value = answer.answer.trim().slice(0, 2000);
      field.selected = true;
      field.aiEvidence = answer.evidence || "";
    }
    render();
    status.textContent = "AI suggestions added. Review every answer before filling.";
  } catch (error) { status.textContent = error.message || "Could not get AI suggestions."; }
  finally { aiButton.disabled = false; }
};
