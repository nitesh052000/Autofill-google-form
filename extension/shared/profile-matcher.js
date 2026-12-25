function norm(value) {
  return (value || "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

export function profileValue(question, profile) {
  const raw = `${question.label} ${question.name} ${question.placeholder}`.toLowerCase();
  const label = norm(raw);
  const fullName = [profile.firstName, profile.middleName, profile.lastName].filter(Boolean).join(" ");
  const hasFirst = /\b(first|given)\s*name\b|\bforename\b/.test(raw);
  const hasLast = /\b(last|family)\s*name\b|\bsurname\b/.test(raw);
  const combined = /\b(first|given)\s*(?:and|&|\/)\s*(last|family)\s+name\b/.test(raw);
  if (combined || (hasFirst && hasLast)) return fullName;

  const educationAnswer = educationProfileValue(raw, profile.education);
  if (educationAnswer !== null) return educationAnswer;
  const rules = [
    [["firstname", "givenname", "forename"], profile.firstName],
    [["middlename"], profile.middleName],
    [["lastname", "surname", "familyname"], profile.lastName],
    [["preferredname", "nickname"], profile.preferredName],
    [["fullname", "legalname"], fullName],
    [["email", "emailaddress"], profile.email],
    [["phone", "mobile", "telephone", "phonenumber"], profile.phone],
    [["linkedin"], profile.linkedin],
    [["portfolio", "website", "personalurl"], profile.website],
    [["addressline1", "streetaddress", "address"], profile.address],
    [["city", "town"], profile.city],
    [["state", "province", "region"], profile.state],
    [["postalcode", "zipcode", "pincode"], profile.postalCode],
    [["country"], profile.country],
    [["workauthorization", "authorizedtowork"], profile.workAuthorization],
    [["sponsorship", "visasponsorship"], profile.sponsorship],
    [["name"], fullName]
  ];
  return rules.find(([aliases, value]) => value && aliases.some(alias => label.includes(alias)))?.[1] || "";
}

export function educationProfileValue(raw, entries) {
  let field = null;
  if (/\b(gpa|cgpa|grade)\b.*\b(scale|out of|maximum)\b|\bscale\b.*\b(gpa|cgpa|grade)\b/.test(raw)) field = "gpaScale";
  else if (/\b(gpa|cgpa|grade point average|grade average|percentage)\b/.test(raw)) field = "gpa";
  else if (/\b(school|campus|institution|university|college)\s+location\b|\blocation of (?:the )?(?:school|university|college)\b/.test(raw)) field = "location";
  else if (/\b(honou?rs?|distinctions?)\b/.test(raw)) field = "honors";
  else if (/\b(coursework|relevant courses|courses taken)\b/.test(raw)) field = "coursework";
  else if (/\b(major|field of study|course of study|discipline|speciali[sz]ation)\b/.test(raw)) field = "fieldOfStudy";
  else if (/\b(graduat(?:ion|e|ed)?|expected completion|completion date|date of completion)\b/.test(raw)) field = /\byear\b/.test(raw) ? "graduationYear" : "endDate";
  else if (/\b(?:(?:enrollment|enrolment)\s+(?:start\s+)?(?:date|year)|attended from|(?:education|school|study|attendance)\s+start\s+(?:date|year)|start\s+(?:date|year)\s+of\s+(?:education|school|study|attendance))\b/.test(raw)) field = /\byear\b/.test(raw) ? "startYear" : "startDate";
  else if (/\b(degree|diploma|qualification|credential|program(?:me)?|education level|level of education)\b/.test(raw)) field = "degree";
  else if (/\b(school|university|college|institution)\b/.test(raw)) field = "institution";
  if (!field) return null;

  const usableEntries = (Array.isArray(entries) ? entries : []).filter(entry =>
    entry && typeof entry === "object" && educationFieldsPresent(entry)
  );
  if (!usableEntries.length) return "";

  const year = value => String(value || "").match(/\d{4}/)?.[0] || "";
  const valueForEntry = education => field === "graduationYear"
    ? year(education.endDate)
    : field === "startYear"
      ? year(education.startDate)
      : education[field];
  const orderedEntries = usableEntries.slice().sort((a, b) =>
    Number(Boolean(b.currentlyStudying)) - Number(Boolean(a.currentlyStudying)) ||
    String(b.endDate || b.startDate || "").localeCompare(String(a.endDate || a.startDate || ""))
  );
  const education = orderedEntries.find(entry => String(valueForEntry(entry) || "").trim());
  return education ? valueForEntry(education) : "";
}

function educationFieldsPresent(education) {
  return ["institution", "degree", "fieldOfStudy", "startDate", "endDate", "location", "gpa", "gpaScale", "honors", "coursework"]
    .some(key => String(education[key] || "").trim()) || Boolean(education.currentlyStudying);
}
