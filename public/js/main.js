const [, page] = location.pathname.split("/");
if (page === "w") (await import("./door.js")).start();
else if (page === "e") (await import("./student.js")).start();
else if (page === "apply") (await import("./apply.js")).start();
else if (page === "review") (await import("./apply.js")).review();
else if (page === "privacy") (await import("./privacy.js")).start();
else if (page === "stage") (await import("./stage.js")).start();
else (await import("./home.js")).start();
if ((!page || page === "apply") && window.top === window) import("./privacy.js").then((m) => m.notice()).catch(() => {});
// The show on top. If it fails, the app still works.
import("./fx.js").then((m) => m.start()).catch(() => {});
