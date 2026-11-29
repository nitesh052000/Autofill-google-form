const DEFAULT_PROFILE = { firstName:"", lastName:"", preferredName:"", email:"", phone:"", address:"", city:"", state:"", postalCode:"", country:"", linkedin:"", website:"", workAuthorization:"", sponsorship:"", experienceEvidence:"" };
const form = document.querySelector("#profile");
chrome.storage.local.get({ profile: DEFAULT_PROFILE }).then(({ profile }) => Object.entries({ ...DEFAULT_PROFILE, ...profile }).forEach(([key, value]) => { if (form.elements[key]) form.elements[key].value = value; }));
form.addEventListener("submit", async event => { event.preventDefault(); await chrome.storage.local.set({ profile: Object.fromEntries(new FormData(form).entries()) }); document.querySelector("#status").textContent = "Saved."; });
