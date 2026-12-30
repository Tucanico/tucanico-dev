const id = { title: "ID", type: "string", pattern: "^[a-z]+$", "x-locked": true };
const text = { type: "string", pattern: "\\S" };

// Different names from the portfolio's on purpose: nothing may depend on those.
export const schema = {
  $schema: "http://json-schema.org/draft-07/schema#",
  type: "object",
  additionalProperties: false,
  required: ["header", "books", "authors"],
  properties: {
    header: { title: "Header", type: "object", required: ["heading"], properties: { heading: text, note: { type: "string" } } },
    books: {
      title: "Books",
      type: "array",
      minItems: 1,
      items: {
        type: "object",
        additionalProperties: false,
        required: ["id", "name", "kind", "pages", "sold"],
        properties: {
          id,
          name: text,
          kind: { enum: ["novel", "essay"] },
          pages: { type: "integer", minimum: 1 },
          sold: { type: "boolean" },
        },
      },
    },
    authors: {
      title: "Authors",
      type: "array",
      items: {
        type: "object",
        required: ["id", "name", "books", "picture"],
        properties: {
          id,
          name: text,
          books: { type: "array", uniqueItems: true, items: { type: "string", "x-ref": "books" } },
          picture: { description: "A link or a file.", type: "string", pattern: "^$|^/\\S+$|^https://\\S+$" },
        },
      },
    },
  },
};

// Loose on purpose: the tests also put wrong values in it.
export const content = (): any => ({
  header: { heading: "Hi" },
  books: [
    { id: "a", name: "Book A", kind: "novel", pages: 10, sold: true },
    { id: "b", name: "Book B", kind: "essay", pages: 20, sold: false },
  ],
  authors: [
    { id: "x", name: "Author X", books: ["a", "b"], picture: "" },
    { id: "y", name: "Author Y", books: ["b"], picture: "/y.svg" },
  ],
});
