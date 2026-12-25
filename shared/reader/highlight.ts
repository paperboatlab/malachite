// Code drawn as an example in a page the reader shows (malachite#436): the text with a span around each keyword, string,
// number, comment, function and type, no script and no network, so the same markup reads in Read mode, the site export
// and the note's HTML. The colours are the kit's `--syn-*` tokens (client/app.css, `.tok-*`), light and dark. A small
// tokenizer per language, not a grammar: it names what a reader's eye picks out, and leaves everything else as it was.
// A language it doesn't know is the text, escaped.

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

type Rule = [cls: string, re: RegExp];
const words = (list: string) => new RegExp(`\\b(?:${list.trim().split(/\s+/).join("|")})\\b`, "y");

const NUMBER =
  /(?:0[xX][\da-fA-F_]+|0[bB][01_]+|0[oO][0-7_]+|(?:\d[\d_]*\.?[\d_]*|\.\d[\d_]*)(?:[eE][+-]?\d+)?(?:im)?)\b/y;

const JULIA_KW = `abstract baremodule begin break catch const continue do else elseif end export finally for function global
  if import in isa let local macro module mutable outer primitive quote return struct try using where while true false nothing missing`;
const PYTHON_KW = `and as assert async await break class continue def del elif else except finally for from global if import in is
  lambda nonlocal not or pass raise return try while with yield True False None self`;
const SHELL_KW = `if then else elif fi for while until do done case esac function select time return exit export local
  readonly declare unset source alias cd echo set shift trap eval exec`;
// a shell's word is one only where a command starts (a line, or after `;`, `&&`, `|`, `(`, a `$` prompt, `then`, `do`…)
// and ends there: `export` in `docs:export`, `local` in `~/.local` and `set` among a command's arguments are words of it
const SHELL_AT = String.raw`(?<=(?:^[ \t]*[$>]?|[;&|(){}\x60!]|(?<![\w./:=~-])(?:then|else|elif|do|if|while|until|time)(?=[ \t]))[ \t]*)`;
const SHELL_END = String.raw`(?![\w./:=~-])`;
const shellWords = (list: string) =>
  new RegExp(`${SHELL_AT}(?:${list.trim().split(/\s+/).join("|")})${SHELL_END}`, "my");
/** `in` belongs after the name `for`, `case` or `select` goes through. */
const SHELL_IN = new RegExp(
  String.raw`(?<=(?<![\w./:=~-])(?:for|case|select)[ \t]+[^\s;&|]+[ \t]+)in${SHELL_END}`,
  "y",
);
const MODELICA_KW = `algorithm and annotation block break class connect connector constant constrainedby der discrete each else
  elseif elsewhen encapsulated end enumeration equation expandable extends external false final flow for function if
  import impure in initial inner input loop model not or outer output package parameter partial protected public pure
  record redeclare replaceable return stream then true type when while within`;

const CPP_KW = `alignas alignof asm auto break case catch class co_await co_return co_yield concept const const_cast
  consteval constexpr constinit continue decltype default delete do dynamic_cast else enum explicit export extern false
  final for friend goto if inline mutable namespace new noexcept nullptr operator override private protected public
  register reinterpret_cast requires return sizeof static static_assert static_cast struct switch template this
  thread_local throw true try typedef typeid typename union using virtual volatile while`;
const CPP_TYPES = `bool char char8_t char16_t char32_t double float int long short signed size_t unsigned void wchar_t`;
const JS_KW = `as async await break case catch class const continue debugger default delete do else export extends false
  finally for from function if import in instanceof let new null of return static super switch this throw true try
  typeof undefined var void while with yield`;
// inside a tag of HTML (its `<` near enough behind)
const IN_TAG = String.raw`(?<=<[A-Za-z][^<>]{0,500}`;

const RULES: Record<string, Rule[]> = {
  julia: [
    ["c", /#=[\s\S]*?(?:=#|$)|#[^\n]*/y],
    ["s", /"""[\s\S]*?(?:"""|$)|"(?:\\[\s\S]|[^"\\])*"?|(?<![\w)\]'])'(?:\\.|[^'\\\n])'/y],
    ["f", /@[\w.!]+/y],
    ["k", words(JULIA_KW)],
    ["n", NUMBER],
    ["t", /\b[A-Z][A-Za-z\d_]*\b(?!\()/y],
    ["f", /\b[A-Za-z_][\w!]*(?=\()/y],
  ],
  python: [
    ["c", /#[^\n]*/y],
    [
      "s",
      /(?:[rRbBfFuU]{1,2})?(?:"""[\s\S]*?(?:"""|$)|'''[\s\S]*?(?:'''|$)|"(?:\\[\s\S]|[^"\\\n])*"?|'(?:\\[\s\S]|[^'\\\n])*'?)/y,
    ],
    ["f", /@[\w.]+/y],
    ["k", words(PYTHON_KW)],
    ["n", NUMBER],
    ["t", /\b[A-Z][A-Za-z\d_]*\b(?!\()/y],
    ["f", /\b[A-Za-z_]\w*(?=\()/y],
  ],
  shell: [
    ["c", /(?<![\w$])#[^\n]*/y],
    ["s", /"(?:\\[\s\S]|[^"\\])*"?|'[^']*'?/y],
    ["t", /\$(?:\{[^}\n]*\}?|[A-Za-z_]\w*|[@*#?$!\d])/y],
    ["k", shellWords(SHELL_KW)],
    ["k", SHELL_IN],
    ["n", /\b\d+(?:\.\d+)?\b/y],
  ],
  json: [
    ["t", /"(?:\\.|[^"\\\n])*"(?=\s*:)/y],
    ["s", /"(?:\\.|[^"\\\n])*"?/y],
    ["k", /\b(?:true|false|null)\b/y],
    ["n", /-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/y],
  ],
  toml: [
    ["c", /#[^\n]*/y],
    ["t", /^[ \t]*\[\[?[^\]\n]*\]\]?/my],
    ["f", /^[ \t]*[\w."-]+(?=[ \t]*=)/my],
    ["s", /"""[\s\S]*?(?:"""|$)|'''[\s\S]*?(?:'''|$)|"(?:\\.|[^"\\\n])*"?|'[^'\n]*'?/y],
    ["k", /\b(?:true|false)\b/y],
    ["n", /[+-]?\d[\d_]*(?:\.\d+)?(?:[eE][+-]?\d+)?\b|\d{4}-\d\d-\d\d(?:[T ][\d:.Z+-]+)?/y],
  ],
  yaml: [
    ["c", /(?<![\w"'])#[^\n]*/y],
    ["f", /^[ \t-]*[\w."/-]+(?=:(?:\s|$))/my],
    ["s", /"(?:\\.|[^"\\\n])*"?|'[^'\n]*'?/y],
    ["k", /\b(?:true|false|null|yes|no)\b/y],
    ["n", /-?\d+(?:\.\d+)?\b/y],
  ],
  cpp: [
    ["c", /\/\*[\s\S]*?(?:\*\/|$)|\/\/[^\n]*/y],
    ["f", /^[ \t]*#[ \t]*[a-z]+(?:[ \t]*<[^>\n]*>)?/my],
    [
      "s",
      /(?:u8|[uUL])?R"([^\s()\\]{0,16})\([\s\S]*?(?:\)\1"|$)|(?:u8|[uUL])?"(?:\\[\s\S]|[^"\\\n])*"?|'(?:\\.|[^'\\\n])+'/y,
    ],
    ["k", words(CPP_KW)],
    ["t", words(CPP_TYPES)],
    ["n", /(?:0[xX][\da-fA-F']+|0[bB][01']+|(?:\d[\d']*\.?[\d']*|\.\d[\d']*)(?:[eE][+-]?\d+)?)[uUlLfFzZ]*(?!\w)/y],
  ],
  javascript: [
    ["c", /\/\*[\s\S]*?(?:\*\/|$)|\/\/[^\n]*/y],
    ["s", /"(?:\\[\s\S]|[^"\\\n])*"?|'(?:\\[\s\S]|[^'\\\n])*'?|`(?:\\[\s\S]|[^`\\])*`?/y],
    // a pattern, where a value starts: its quotes and slashes are its own
    ["s", /(?<=(?:^|[(,=:[!&|?{};]|\breturn)[ \t]*)\/(?![*/])(?:\\.|\[(?:\\.|[^\]\\\n])*\]|[^/\\\n])+\/[dgimsuvy]*/my],
    ["k", new RegExp(`(?<![.$\\w])(?:${JS_KW.trim().split(/\s+/).join("|")})(?![$\\w])`, "y")],
    [
      "n",
      /(?<![$\w])(?:0[xX][\da-fA-F_]+|0[bB][01_]+|0[oO][0-7_]+|(?:\d[\d_]*\.?[\d_]*|\.\d[\d_]*)(?:[eE][+-]?\d+)?)n?(?!\w)/y,
    ],
    ["f", /(?<![$\w])[A-Za-z_$][\w$]*(?=\()/y],
  ],
  html: [
    ["c", /<!--[\s\S]*?(?:-->|$)/y],
    ["f", /<![^>]*>?/y],
    ["t", /(?<=<\/?)[A-Za-z][\w:-]*/y],
    ["f", new RegExp(`${IN_TAG}\\s)[^\\s"'<>/=]+`, "y")],
    ["s", new RegExp(`${IN_TAG}=[ \\t]*)(?:"[^"]*"?|'[^']*'?|[^\\s"'=<>\`]+)`, "y")],
  ],
  modelica: [
    ["c", /\/\*[\s\S]*?(?:\*\/|$)|\/\/[^\n]*/y],
    ["s", /"(?:\\.|[^"\\])*"?/y],
    ["k", words(MODELICA_KW)],
    ["n", NUMBER],
    ["t", /\b(?:Real|Integer|Boolean|String)\b/y],
    ["f", /\b[A-Za-z_]\w*(?=\()/y],
  ],
};
const ALIAS: Record<string, string> = {
  julia: "julia",
  python: "python",
  jl: "julia",
  py: "python",
  python3: "python",
  sh: "shell",
  bash: "shell",
  zsh: "shell",
  shell: "shell",
  console: "shell",
  json: "json",
  jsonc: "json",
  toml: "toml",
  yaml: "yaml",
  yml: "yaml",
  modelica: "modelica",
  mo: "modelica",
  cpp: "cpp",
  "c++": "cpp",
  cxx: "cpp",
  cc: "cpp",
  hpp: "cpp",
  javascript: "javascript",
  js: "javascript",
  mjs: "javascript",
  cjs: "javascript",
  html: "html",
  htm: "html",
};

/** The language a fence's info string names, as a tokenizer's name ("jl" and "julia" are julia), or null. */
export const highlightLang = (info: string | undefined): string | null =>
  ALIAS[(info ?? "").trim().split(/\s/)[0].toLowerCase()] ?? null;

/** `text` as HTML: escaped, with a `<span class="tok-…">` around what `lang` (a name `highlightLang` gave) makes of
 *  it: k keyword, s string, n number, c comment, f function, t type. A language with no rules is only escaped. */
export function highlight(lang: string | null, text: string): string {
  const rules = lang ? RULES[lang] : undefined;
  if (!rules) return esc(text);
  let out = "",
    plain = 0,
    i = 0;
  const flush = (to: number) => {
    if (to > plain) out += esc(text.slice(plain, to));
  };
  while (i < text.length) {
    let hit: [string, number] | null = null;
    for (const [cls, re] of rules) {
      re.lastIndex = i;
      const m = re.exec(text);
      if (m && m[0].length) {
        hit = [cls, m[0].length];
        break;
      }
    }
    // a word that no rule takes is passed whole, so a keyword inside it ("endpoint") is not found
    if (!hit) {
      const w = /[A-Za-z_]\w*/y;
      w.lastIndex = i;
      const m = w.exec(text);
      i += m ? m[0].length : 1;
      continue;
    }
    flush(i);
    out += `<span class="tok-${hit[0]}">${esc(text.slice(i, i + hit[1]))}</span>`;
    i += hit[1];
    plain = i;
  }
  flush(text.length);
  return out;
}
