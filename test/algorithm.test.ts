// The language of an `algorithm` block (shared/algorithm.ts, malachite#718): twenty well known algorithms read and
// written back letter for letter, each line of the kind it is; whatever else a file holds (tabs, odd levels, empty
// lines, Windows line ends, a line of no known kind, HTML) read and written back too; and which text is words.
import assert from "node:assert/strict";
import { test } from "node:test";
import { isWords, namesOf, parse, type Step, write } from "../shared/algorithm.ts";

/** The steps' kinds, those inside a step in brackets after it. */
const shape = (steps: Step[]): string =>
  steps.map((s) => (s.steps.length ? `${s.kind}(${shape(s.steps)})` : s.kind)).join(" ");
/** A line's words and fields, without its indent, remark and end. */
const content = (s: { text: string[]; fields: string[] }) =>
  s.text.reduce((all, t, i) => all + (i ? s.fields[i - 1] : "") + t, "").trim();

/** Each algorithm, and the kinds its lines are read as. */
const ALGORITHMS: [string, string][] = [
  [
    `Algorithm: Bisection
Input: a function f, an interval [a, b] with a change of sign, a tolerance tol
Output: a zero of f

while b - a > tol
  c <- (a + b) / 2
  if f(a) * f(c) < 0  // the zero is at the left
    b <- c
  else
    a <- c
return (a + b) / 2`,
    "while(set if(set) else(set)) return",
  ],
  [
    `Algorithm: Shortest paths
Input: a graph G with a length w(u, v) for each edge, a start s
Output: the distance d(v) of every node v from s

for each v in G
  d(v) <- inf
d(s) <- 0
Q <- all nodes of G
while Q is not empty
  u <- the node in Q with the smallest d(u)
  remove u from Q
  for each v in the neighbours of u
    if d(u) + w(u, v) < d(v)  // a shorter way
      d(v) <- d(u) + w(u, v)
return d`,
    "each(set) set set while(set do each(if(set))) return",
  ],
  [
    `Algorithm: Newton's method
Input: a function f, its derivative df, a first guess x_0, a tolerance tol
Output: a zero x of f

x <- x_0
repeat until abs(step) < tol
  if df(x) = 0
    return "no zero: the slope is flat"
  step <- f(x) / df(x)
  x <- x - step
return x`,
    "set repeat(if(return) set set) return",
  ],
  [
    `Algorithm: Greatest common divisor
Input: two integers a and b, not both 0
Output: gcd(a, b)

while b != 0
  (a, b) <- (b, a mod b)
return abs(a)`,
    "while(set) return",
  ],
  [
    `Algorithm: Binary search
Input: a sorted array x_1, ..., x_n and a value y
Output: an index i with x_i = y, or 0 when there is none

lo <- 1
hi <- n
while lo <= hi
  mid <- floor((lo + hi) / 2)
  if x_mid = y
    return mid
  else if x_mid < y
    lo <- mid + 1  // y is in the upper half
  else
    hi <- mid - 1
return 0`,
    "set set while(set if(return) elif(set) else(set)) return",
  ],
  [
    `Algorithm: Quicksort
Input: an array A and the ends lo and hi of the part to sort
Output: A with that part in order

if lo >= hi
  return
p <- A_hi  // the pivot
i <- lo
for j from lo to hi - 1
  if A_j < p
    swap A_i and A_j
    i <- i + 1
swap A_i and A_hi
Quicksort(A, lo, i - 1)
Quicksort(A, i + 1, hi)`,
    "if(return) set set for(if(do set)) do do do",
  ],
  [
    `Algorithm: Merge sort
Input: a list L of n numbers
Output: the numbers of L in order

if n <= 1
  return L
m <- floor(n / 2)
left <- the first m numbers, sorted this way
right <- the rest, sorted this way
out <- an empty list
while left and right are not empty
  if the head of left <= the head of right
    move the head of left to out
  else
    move the head of right to out
return out followed by what is left`,
    "if(return) set set set set while(if(do) else(do)) return",
  ],
  [
    `Algorithm: Gradient descent
Input: a loss L, a first point theta_0, a step size alpha, a tolerance tol
Output: a point theta with a small gradient

theta <- theta_0
repeat until norm(g) < tol
  g <- the gradient of L at theta
  theta <- theta - alpha * g  // downhill
return theta`,
    "set repeat(set set) return",
  ],
  [
    `Algorithm: Kalman filter step
Input: the estimate x and its covariance P, a control u, a measurement z
Output: the new x and P

x <- F * x + B * u  // predict
P <- F * P * F^T + Q
S <- H * P * H^T + R
K <- P * H^T * S^-1  // the gain
x <- x + K * (z - H * x)  // correct
P <- (I - K * H) * P
return (x, P)`,
    "set set set set set set return",
  ],
  [
    `Algorithm: PID step
Input: the error e, the gains K_p, K_i and K_d, the time step dt, the limits u_min and u_max
Output: the command u

I <- I + e * dt
D <- (e - e_prev) / dt
u <- K_p * e + K_i * I + K_d * D
if u > u_max
  u <- u_max
  I <- I - e * dt  // no wind-up
else if u < u_min
  u <- u_min
  I <- I - e * dt
e_prev <- e
return u`,
    "set set set if(set set) elif(set set) set return",
  ],
  [
    `Algorithm: Runge-Kutta step of order 4
Input: a function f of t and y, the state y_n at t_n, a step h
Output: the state at t_n + h

k_1 <- f(t_n, y_n)
k_2 <- f(t_n + h/2, y_n + h/2 * k_1)
k_3 <- f(t_n + h/2, y_n + h/2 * k_2)
k_4 <- f(t_n + h, y_n + h * k_3)
return y_n + h/6 * (k_1 + 2*k_2 + 2*k_3 + k_4)`,
    "set set set set return",
  ],
  [
    `Algorithm: Union-find
Input: a forest given by parent(x), the ranks rank(x), two items a and b
Output: one set holding both a and b

to Find(x), the root of x
  while parent(x) != x
    parent(x) <- parent(parent(x))  // halve the path
    x <- parent(x)
  return x
r_a <- Find(a)
r_b <- Find(b)
if r_a != r_b
  if rank(r_a) < rank(r_b)
    (r_a, r_b) <- (r_b, r_a)
  parent(r_b) <- r_a
  if rank(r_a) = rank(r_b)
    rank(r_a) <- rank(r_a) + 1`,
    "do(while(set set) return) set set if(if(set) set if(set))",
  ],
  [
    `Algorithm: Sieve of Eratosthenes
Input: an integer n >= 2
Output: the primes up to n

mark every number from 2 to n as prime
for i from 2 to floor(sqrt(n))
  if i is marked as prime
    for j from i^2 to n in steps of i
      mark j as composite
return the numbers still marked as prime`,
    "do for(if(for(do))) return",
  ],
  [
    `Algorithm: Breadth-first search
Input: a graph G and a start node s
Output: the number of edges d(v) from s to every node v it reaches

Q <- a queue holding s
d(s) <- 0
while Q is not empty
  u <- the first node taken from Q
  for each v in the neighbours of u
    if v has no d(v) yet
      d(v) <- d(u) + 1
      add v to the end of Q
return d`,
    "set set while(set each(if(set do))) return",
  ],
  [
    `Algorithm: Depth-first search
Input: a graph G, a node u
Output: every node reachable from u, marked as seen

mark u as seen
for each v in the neighbours of u
  if v is not seen
    Depth-first search(G, v)`,
    "do each(if(do))",
  ],
  [
    `Algorithm: Insertion sort
Input: an array A with n items
Output: A in order

for i from 2 to n
  key <- A_i
  j <- i - 1
  while j >= 1 and A_j > key
    A_(j+1) <- A_j  // shift right
    j <- j - 1
  A_(j+1) <- key`,
    "for(set set while(set set) set)",
  ],
  [
    `Algorithm: Power by squaring
Input: a number x and an integer n >= 0
Output: x^n

y <- 1
while n > 0
  if n mod 2 = 1
    y <- y * x
  x <- x * x
  n <- n div 2
return y`,
    "set while(if(set) set set) return",
  ],
  [
    `Algorithm: Knuth-Morris-Pratt search
Input: a text T of length n, a pattern P of length m, its table pi of the longest borders
Output: the first place of P in T, or 0

q <- 0  // characters matched so far
for i from 1 to n
  while q > 0 and P_(q+1) != T_i
    q <- pi(q)
  if P_(q+1) = T_i
    q <- q + 1
  if q = m
    return i - m + 1
return 0`,
    "set for(while(set) if(set) if(return)) return",
  ],
  [
    `Algorithm: Minimum spanning tree
Input: a connected graph with nodes V and edges E, a weight w(e) for each edge
Output: the edges F of a tree of least total weight

F <- {}
for each v in V
  make a set holding only v
sort E by weight, the lightest first  // with [[Merge sort]]
for each e = (u, v) in E
  if u and v are in different sets
    F <- F plus e
    join the sets of u and v
return F`,
    "set each(do) do each(if(set do)) return",
  ],
  [
    `Algorithm: Power iteration
Input: a square matrix A, a tolerance tol
Output: the largest eigenvalue lambda of A and its eigenvector v

v <- a random vector of length 1
lambda <- 0
repeat until abs(lambda - mu) < tol
  mu <- lambda
  w <- A * v
  v <- w / norm(w)
  lambda <- v^T * A * v  // the Rayleigh quotient
return (lambda, v)`,
    "set set repeat(set set set set) return",
  ],
];

test("twenty algorithms are read and written back letter for letter, each line of its kind", () => {
  assert.equal(ALGORITHMS.length, 20);
  for (const [src, kinds] of ALGORITHMS) {
    const a = parse(src);
    assert.equal(write(a), src);
    assert.equal(shape(a.steps), kinds, a.head[0].fields[0]);
    assert.deepEqual(
      a.head.map((h) => h.part),
      ["title", "input", "output"],
    );
    // and with the line ends of Windows, or a last one, it is read the same
    for (const other of [src.replaceAll("\n", "\r\n"), `${src}\n`, `${src.replaceAll("\n", "\r\n")}\r\n`]) {
      const b = parse(other);
      assert.equal(write(b), other);
      assert.equal(shape(b.steps), kinds);
      assert.deepEqual(
        b.head.map((h) => h.fields),
        a.head.map((h) => h.fields),
      );
    }
  }
});

test("the fields of a line are what stands between its words", () => {
  const step = (line: string) => {
    const s = parse(line).steps[0];
    return [s.kind, ...s.fields];
  };
  assert.deepEqual(step("x <- a + 1"), ["set", "x", "a + 1"]);
  assert.deepEqual(step("x ← a"), ["set", "x", "a"]);
  assert.deepEqual(step("x<-a"), ["set", "x", "a"]);
  assert.deepEqual(step("x <-"), ["set", "x", ""]);
  assert.deepEqual(step("for each v in G"), ["each", "v", "G"]);
  assert.deepEqual(step("for i from 1 to n"), ["for", "i", "1", "n"]);
  assert.deepEqual(step("While x > 0"), ["while", "x > 0"]);
  assert.deepEqual(step("repeat until done"), ["repeat", "done"]);
  assert.deepEqual(step("if x = 0"), ["if", "x = 0"]);
  assert.deepEqual(step("else if x > 0"), ["elif", "x > 0"]);
  assert.deepEqual(step("else"), ["else"]);
  assert.deepEqual(step("return"), ["return", ""]);
  assert.deepEqual(step("return x_n"), ["return", "x_n"]);
  // no known kind: a step in words, its whole text
  assert.deepEqual(step("for all v: relax"), ["do", "for all v: relax"]);
  assert.deepEqual(step("for each edge of G"), ["do", "for each edge of G"]);
  assert.deepEqual(step("while"), ["do", "while"]);
  assert.deepEqual(step('print "a <- b"'), ["do", 'print "a <- b"']);
  assert.deepEqual(step("returned <- 1"), ["set", "returned", "1"]);
});

test("a remark is at the end, unless its slashes are an address's or in quoted words or a link", () => {
  const read = (line: string) => {
    const s = parse(line).steps[0];
    return [content(s), s.remark];
  };
  assert.deepEqual(read("x <- 1  // why"), ["x <- 1", "why"]);
  assert.deepEqual(read("x <- 1//why"), ["x <- 1", "why"]);
  assert.deepEqual(read("// only a remark"), ["", "only a remark"]);
  assert.deepEqual(read("read https://example.org/a  // the file"), ["read https://example.org/a", "the file"]);
  assert.deepEqual(read('split at "//" and go'), ['split at "//" and go', ""]);
  assert.deepEqual(read("see [[a//b]] // here"), ["see [[a//b]]", "here"]);
  assert.deepEqual(read("x <- 1 //"), ["x <- 1", ""]);
});

test("a remark alone holds no steps and closes no loop that goes on after it", () => {
  const src = "while a\n  b\n// still inside\n  c\nd\n  // inside d\n// after";
  const a = parse(src);
  assert.equal(write(a), src);
  assert.equal(shape(a.steps), "while(do do do) do(do) do");
});

test("tabs, odd levels and empty lines are kept, and say what is inside what", () => {
  for (const [src, kinds] of [
    ["for i from 1 to n\n\tx <- x + i\n\t\ty <- 1\nz <- 2", "for(set(set)) set"],
    ["for i from 1 to n\n\tx <- 1\n    y <- 2", "for(set set)"], // a tab goes to the fourth column
    ["while a\n   b\n c\n     d\ne", "while(do do(do)) do"],
    ["while a\n    b\n  c", "while(do do)"],
    ["\n\nif a\n\n  b\n   \n\t\n  c\n\n\n", "if(do do)"],
    ["   x <- 1\n y <- 2", "set set"],
    ["a\n\u00a0\u00a0b", "do(do)"],
  ]) {
    const a = parse(src);
    assert.equal(write(a), src, JSON.stringify(src));
    assert.equal(shape(a.steps), kinds, JSON.stringify(src));
  }
});

test("the head is the lines before the first step: each may be left out, none is lost", () => {
  const two = parse("Input: a\ninput : b\n\nAlgorithm:\nx <- 1\nOutput: c");
  assert.deepEqual(
    two.head.map((h) => [h.part, h.fields[0]]),
    [
      ["input", "a"],
      ["input", "b"],
      ["title", ""],
    ],
  );
  assert.equal(shape(two.steps), "set do"); // a head line after the first step is a step in words
  assert.equal(write(two), "Input: a\ninput : b\n\nAlgorithm:\nx <- 1\nOutput: c");
  assert.deepEqual(parse("x <- 1").head, []);
  for (const src of ["", "\n", "   ", "\r\n\r\n", "Algorithm: A  // the first"]) assert.equal(write(parse(src)), src);
});

test("text that looks like HTML stays text", () => {
  const src = `Algorithm: <b>bold</b>
<script>alert("x")</script>
if a < b && b > c
  x <- "<img src=x onerror=1>"  // </div>`;
  const a = parse(src);
  assert.equal(write(a), src);
  assert.deepEqual(a.head[0].fields, ["<b>bold</b>"]);
  assert.deepEqual(a.steps[0].fields, ['<script>alert("x")</script>']);
  assert.equal(shape(a.steps), "do if(set)");
  assert.equal(a.steps[1].steps[0].remark, "</div>");
});

test("whatever a block holds is written back as it was", () => {
  // every kind of piece the language reads, thrown together at random: the same seed every run
  const PIECES = [
    "for each ",
    "for ",
    " from ",
    " to ",
    " in ",
    "while ",
    "repeat until ",
    "if ",
    "else",
    "return",
    "Algorithm:",
    "Input:",
    " <- ",
    "←",
    "//",
    ":",
    '"',
    "[[",
    "]]",
    " ",
    "  ",
    "\t",
    "\n",
    "\r\n",
    "\r",
    "x",
    "_(",
    ")",
    "^",
    "a b",
    "<",
    ">",
    "&",
    "\u00a0",
    "\u2028",
    "é",
  ];
  let seed = 718;
  const next = (n: number) => {
    seed = (seed * 48271) % 2147483647;
    return seed % n;
  };
  for (let run = 0; run < 5000; run++) {
    let src = "";
    for (let i = next(40); i > 0; i--) src += PIECES[next(PIECES.length)];
    assert.equal(write(parse(src)), src, JSON.stringify(src));
  }
});

test("two names side by side are words; anything else is a formula", () => {
  for (const words of [
    "Q is not empty",
    "the queue is not empty",
    "f(x) for the last x",
    "wait 2 seconds",
    "all nodes of G",
    "sort E by weight",
    "queue length",
    "run [[Solver]]",
    'print "done"',
    "F x",
    "la coda è vuota",
    "the max value",
    "the length L",
    "min heap",
  ])
    assert.equal(isWords(words), true, words);
  for (const formula of [
    "b - a > tol",
    "a and b",
    "not done",
    "x_k",
    "n mod 2 = 0",
    "f(a) * f(c) < 0",
    '"a word"',
    "2 pi",
    "log n",
    "max x_i",
    "n log n",
    "n log(n)",
    "eta log 2",
    "(a + b) / 2",
    "x_mid",
    "",
  ])
    assert.equal(isWords(formula), false, formula);
});

test("the names the steps work with are those of their formulas", () => {
  const sorted = (src: string) => [...namesOf(parse(src))].sort();
  assert.deepEqual(sorted(ALGORITHMS[1][0]), ["G", "Q", "d", "s", "u", "v", "w"]);
  assert.deepEqual(sorted("x <- the best one\nif n mod 2 = 0\n  k <- log n"), ["k", "n", "x"]);
});
