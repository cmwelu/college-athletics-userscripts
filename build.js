// Regenerates opponent-links.user.js from src/opponent-links.template.js + data/schools.js
//   node build.js
// Remember to bump @version in the template so Tampermonkey picks up the update.
const fs = require("fs"), vm = require("vm"), path = require("path");
const ctx = {}; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, "data/schools.js"), "utf8") + ";this.S=SCHOOLS;this.P=SPORTS;", ctx);
const schools = ctx.S.map(([name, short, , home, , , loc, plat, sports]) => [name, short, home, plat, sports, loc]);
const tpl = fs.readFileSync(path.join(__dirname, "src/opponent-links.template.js"), "utf8");
const out = tpl.replace("/*SCHOOLS_DATA*/[]", JSON.stringify(schools).replace(/\],\[/g, "],\n[")).replace("/*SPORTS_DATA*/[]", JSON.stringify(ctx.P));
fs.writeFileSync(path.join(__dirname, "opponent-links.user.js"), out);
// small header-only file Tampermonkey polls for new versions
fs.writeFileSync(path.join(__dirname, "opponent-links.meta.js"), out.slice(0, out.indexOf("// ==/UserScript==") + "// ==/UserScript==".length) + "\n");
console.log("wrote opponent-links.user.js", (out.length / 1024).toFixed(0) + " KB,", schools.length, "schools");
