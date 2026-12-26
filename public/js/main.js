const [, page] = location.pathname.split("/");
if (page === "w") (await import("./door.js")).start();
else if (page === "e") (await import("./student.js")).start();
else if (page === "stage") (await import("./stage.js")).start();
else (await import("./home.js")).start();
// The show on top. If it fails, the app still works.
import("./fx.js").then((m) => m.start()).catch(() => {});
