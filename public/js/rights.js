// Who may do what, as the manager sees it under Security. A test asks the real server each of these as every role, so this table
// cannot say anything else than what the server does.
export const ROLES = ["counsellor", "lead", "finance", "manager"];
export const RIGHTS = [
  ["Open a student and write to them", "own", "all", "", "all"],
  ["Give students to someone else", "", "all", "", "all", "/assign"],
  ["Bring in an old list", "", "all", "", "all", "/import"],
  ["Record a fee", "", "", "all", "all", "fee"],
  ["Erase a student", "", "", "", "all", "erase"],
  ["Add people and approve computers", "", "", "", "all", "/staff"],
  ["Change the rules", "", "", "", "all", "/controls"],
  ["Read the activity log", "", "", "", "all", "/log"],
  ["See a phone number or an email", "", "", "", ""],
  ["Export the list", "", "", "", ""],
];
