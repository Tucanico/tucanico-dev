import { expect, test } from "vitest";
import { emptyForm, errorsByPath, examplesOf, fromForm, idsOf, markSaved, newEntry, removeReferences, toForm, usersOf } from "../app/admin/content/form";
import { commitMessage } from "../app/admin/content/message";
import { labelOf } from "../app/admin/content/schema";
import type { FormEntry } from "../app/admin/content/types";
import { content, schema } from "./content.fixtures";

type Content = ReturnType<typeof content>;

test("an entry is called by its first text, never by a choice", () => {
  const { items } = schema.properties.books;
  expect(labelOf(items, content().books[0])).toBe("Book A");
  expect(labelOf(items, { ...content().books[0], name: " " })).toBe("a");
  expect(labelOf(items, emptyForm(items))).toBeUndefined();
});

test("the form gives back the same text it was made from", () => {
  expect(JSON.stringify(fromForm(toForm(content())))).toBe(JSON.stringify(content()));
});

test("a new entry has the required fields in order, with nothing chosen", () => {
  expect(JSON.stringify(emptyForm(schema.properties.books.items))).toBe(
    '{"id":"","name":"","kind":"","pages":"","sold":false}',
  );
  expect(emptyForm(schema.properties.header)).toEqual({ heading: "" });
});

test("a field's example is its first value in the content, cut to one short line", () => {
  // As it arrives from GitHub, where no two fields share an object.
  const parsed = JSON.parse(JSON.stringify(schema));
  const data = content();
  data.header.heading = `${"a".repeat(80)}\nsecond line`;
  const examples = examplesOf(parsed, data);
  const authors = parsed.properties.authors.items.properties;

  expect(examples.get(parsed.properties.header.properties.heading)).toBe(`e.g. ${"a".repeat(60)}…`);
  expect(examples.get(parsed.properties.books.items.properties.pages)).toBe("e.g. 10");
  expect(examples.get(authors.picture)).toBe("e.g. /y.svg");
  expect(examples.get(parsed.properties.header.properties.note)).toBeUndefined();
});

test("an entry stops being new once it is saved", () => {
  const form = { books: [newEntry(schema.properties.books.items)] };
  expect(form.books[0].isNew).toBe(true);
  expect((markSaved(form).books as FormEntry[])[0]).toMatchObject({ key: form.books[0].key, isNew: false });
});

test("an error follows its entry when the list is reordered", () => {
  const form = toForm(content());
  (form.books as FormEntry[]).reverse();
  expect(errorsByPath(form, [{ pointer: "/books/0/name", message: "Bad" }, { pointer: "", message: "Whole" }])).toEqual({
    "/books/saved-1/name": ["Bad"],
    "": ["Whole"],
  });
});

test("the users of an entry are found, and its references removed", () => {
  const form = toForm(content());
  expect(idsOf(schema, form, "books")).toEqual(["a", "b"]);
  expect(usersOf(schema, form, "books", "b")).toEqual(["Author X", "Author Y"]);
  expect(usersOf(schema, form, "books", "a")).toEqual(["Author X"]);
  const expected = content();
  expected.authors[0].books = ["a"];
  expected.authors[1].books = [];
  expect(fromForm(removeReferences(schema, form, "books", "b"))).toEqual(expected);
});

test.each<[string, (data: Content) => void]>([
  ["content: update a", (data) => (data.books[0].name = "New")],
  ["content: update header", (data) => (data.header.heading = "New")],
  ["content: add c", (data) => data.books.push({ ...data.books[0], id: "c" })],
  ["content: reorder books", (data) => data.books.reverse()],
  ["content: delete b, update x, y", (data) => {
    data.books.pop();
    data.authors[0].books = ["a"];
    data.authors[1].books = [];
  }],
  ["content: add 4 books", (data) => data.books.push(...["c", "d", "e", "f"].map((id) => ({ ...data.books[0], id })))],
])("the commit says %s", (message, edit) => {
  const after = content();
  edit(after);
  expect(commitMessage(schema, content(), after)).toBe(message);
});
