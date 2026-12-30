"use client";

import { createContext, useContext, useEffect, useRef, useState, type AriaAttributes, type ChangeEvent } from "react";
import { childPath, countErrors, idsOf, newEntry } from "./form";
import { idKeyOf, isListSchema, isObjectSchema, labelOf } from "./schema";
import type { ErrorsByPath, FormEntry, FormObject, FormValue, ListSchema, ObjectSchema, Schema } from "./types";
import styles from "./content.module.css";
import ui from "../ui.module.css";

export type RemovalRequest = {
  path: string;
  name: string;
  itemSchema: Schema;
  value: FormValue;
  onConfirm: () => void;
};

type FormContextValue = {
  schema: ObjectSchema;
  form: FormObject;
  examples: Map<Schema, string>;
  errors: ErrorsByPath;
  clearErrors: (path: string) => void;
  requestRemoval: (request: RemovalRequest) => void;
};

// The editor always provides it, so nothing here has to handle its absence.
export const FormContext = createContext<FormContextValue>(null!);

type Change = (value: FormValue) => void;

type FieldProps = {
  schema: Schema;
  name?: string;
  path: string;
  value: FormValue;
  onChange: Change;
  isLocked?: boolean;
  label?: string;
};

type ControlProps = Pick<AriaAttributes, "aria-label" | "aria-invalid" | "aria-describedby"> & { id: string };

const isSimple = (schema: Schema) =>
  Boolean(schema.enum || schema["x-ref"]) || ["string", "integer", "number", "boolean"].includes(schema.type ?? "");

function Messages({ id, messages }: { id: string; messages?: string[] }) {
  if (!messages) return null;
  return (
    <p id={id} className={`${styles.help} ${ui.error}`}>
      {messages.join(". ")}
    </p>
  );
}

type PickerProps = ControlProps & { options: FormValue[]; value: FormValue; onChange: Change; disabled?: boolean };

function Picker({ options, value, onChange, ...props }: PickerProps) {
  const isKnown = options.includes(value);
  return (
    <select
      {...props}
      className={ui.input}
      value={isKnown ? String(options.indexOf(value)) : ""}
      onChange={(event) => onChange(options[Number(event.target.value)])}
    >
      {!isKnown && (
        <option value="" disabled>
          {value ? `${value} (does not exist)` : "Choose"}
        </option>
      )}
      {options.map((option, index) => (
        <option key={String(option)} value={index}>
          {String(option)}
        </option>
      ))}
    </select>
  );
}

type InputProps = ControlProps & Pick<FieldProps, "schema" | "value" | "onChange" | "isLocked">;

function Input({ schema, value, onChange, isLocked, ...props }: InputProps) {
  const { schema: root, form, examples } = useContext(FormContext);

  if (schema.enum || schema["x-ref"]) {
    const options = schema.enum ?? idsOf(root, form, schema["x-ref"] ?? "");
    return <Picker {...props} disabled={isLocked} options={options} value={value} onChange={onChange} />;
  }
  if (schema.type === "boolean") {
    return (
      <input
        {...props}
        type="checkbox"
        role="switch"
        className={styles.switch}
        disabled={isLocked}
        checked={value === true}
        onChange={(event) => onChange(event.target.checked)}
      />
    );
  }
  if (schema.type === "string") {
    const text = {
      ...props,
      className: ui.input,
      placeholder: examples.get(schema),
      readOnly: isLocked,
      value: (value ?? "") as string,
      onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange(event.target.value),
    };
    return schema["x-multiline"] ? <textarea {...text} rows={6} /> : <input {...text} type="text" />;
  }
  return (
    <input
      {...props}
      type="number"
      className={ui.input}
      placeholder={examples.get(schema)}
      readOnly={isLocked}
      min={schema.minimum}
      max={schema.maximum}
      step={schema.type === "integer" ? 1 : "any"}
      value={(value ?? "") as string | number}
      onChange={(event) => onChange(event.target.value === "" ? "" : Number(event.target.value))}
    />
  );
}

function SimpleField({ schema, name, path, value, onChange, isLocked, label }: FieldProps) {
  const { errors, clearErrors } = useContext(FormContext);
  const title = label ?? schema.title ?? name;
  const messages = errors[path];
  // In a list the entry's position is its name, and the help stands above the list.
  const description = label ? undefined : schema.description;
  const describedBy = [description && `${path}-help`, messages && `${path}-error`].filter(Boolean).join(" ");
  const input = (
    <Input
      id={path}
      schema={schema}
      value={value}
      isLocked={isLocked}
      aria-label={label}
      aria-invalid={messages ? true : undefined}
      aria-describedby={describedBy || undefined}
      onChange={(next) => {
        clearErrors(path);
        onChange(next);
      }}
    />
  );

  return (
    <div className={schema.type === "boolean" ? `${styles.field} ${styles.switchField}` : styles.field}>
      {!label && <label htmlFor={path}>{title}</label>}
      {input}
      {description && (
        <p id={`${path}-help`} className={`${styles.help} ${ui.muted}`}>
          {description}
        </p>
      )}
      <Messages id={`${path}-error`} messages={messages} />
    </div>
  );
}

type ObjectFieldsProps = { schema: ObjectSchema; path: string; value: FormValue; onChange: Change; isNew?: boolean };

function ObjectFields({ schema, path, value, onChange, isNew }: ObjectFieldsProps) {
  const fields = value as FormObject | undefined;
  return Object.entries(schema.properties).map(([name, property]) => (
    <Field
      key={name}
      schema={property}
      name={name}
      path={childPath(path, name)}
      value={fields?.[name]}
      isLocked={Boolean(property["x-locked"]) && !isNew}
      onChange={(next) => {
        const rest = { ...fields };
        // A field that is not required and gets emptied leaves the file.
        if (next === "" && !schema.required?.includes(name)) delete rest[name];
        else rest[name] = next;
        onChange(rest);
      }}
    />
  ));
}

type EntryButtonsProps = {
  name: string;
  index: number;
  count: number;
  onMove: (step: number) => void;
  onRemove: () => void;
};

function EntryButtons({ name, index, count, onMove, onRemove }: EntryButtonsProps) {
  return (
    <div className={styles.entryButtons}>
      <button type="button" aria-label={`Move ${name} up`} disabled={index === 0} onClick={() => onMove(-1)}>
        ↑
      </button>
      <button type="button" aria-label={`Move ${name} down`} disabled={index === count - 1} onClick={() => onMove(1)}>
        ↓
      </button>
      <button type="button" aria-label={`Delete ${name}`} onClick={onRemove}>
        ✕
      </button>
    </div>
  );
}

type EntryProps = EntryButtonsProps & {
  schema: Schema;
  path: string;
  entry: FormEntry;
  isAdded: boolean;
  onChange: Change;
};

function Entry({ schema, path, entry, name, isAdded, onChange, ...buttons }: EntryProps) {
  const { errors } = useContext(FormContext);
  const [isOpen, setIsOpen] = useState(isAdded);
  const ref = useRef<HTMLLIElement>(null);
  const count = countErrors(errors, path);
  const isFolding = isObjectSchema(schema);
  const idKey = isFolding && idKeyOf(schema);
  const id = idKey ? ((entry.value as FormObject)[idKey] as string) : undefined;

  useEffect(() => {
    if (isAdded) ref.current?.querySelector<HTMLElement>("input, select, textarea")?.focus();
  }, [isAdded]);

  const content = isFolding ? (
    <ObjectFields schema={schema} path={path} value={entry.value} isNew={entry.isNew} onChange={onChange} />
  ) : (
    <Field schema={schema} path={path} value={entry.value} label={name} onChange={onChange} />
  );

  if (!isFolding) {
    return (
      <li ref={ref} className={styles.row}>
        {content}
        <EntryButtons name={name} {...buttons} />
      </li>
    );
  }
  return (
    <li ref={ref} className={styles.entry}>
      <div className={styles.row}>
        <button type="button" className={styles.entryTitle} aria-expanded={isOpen} onClick={() => setIsOpen(!isOpen)}>
          <span>{name}</span>
          {id && id !== name && <small className={ui.muted}>{id}</small>}
          {count > 0 && <small className={ui.error}>{count === 1 ? "1 error" : `${count} errors`}</small>}
        </button>
        <EntryButtons name={name} {...buttons} />
      </div>
      {isOpen && <div className={styles.entryBody}>{content}</div>}
    </li>
  );
}

type ListProps = { schema: ListSchema; path: string; value?: FormEntry[]; onChange: Change };

function List({ schema, path, value = [], onChange }: ListProps) {
  const { errors, clearErrors, requestRemoval } = useContext(FormContext);
  const [addedKey, setAddedKey] = useState<string | null>(null);
  const itemTitle = schema.items.title ?? "Entry";

  function change(next: FormEntry[]) {
    clearErrors(path);
    onChange(next);
  }

  function move(index: number, step: number) {
    const next = [...value];
    [next[index], next[index + step]] = [next[index + step], next[index]];
    change(next);
  }

  function remove(entry: FormEntry, name: string) {
    const onConfirm = () => change(value.filter(({ key }) => key !== entry.key));
    if (!isObjectSchema(schema.items)) return onConfirm();
    return requestRemoval({ path, name, itemSchema: schema.items, value: entry.value, onConfirm });
  }

  return (
    <>
      <Messages id={`${path}-error`} messages={errors[path]} />
      <ol className={styles.list}>
        {value.map((entry, index) => {
          const name = labelOf(schema.items, entry.value) ?? `${itemTitle} ${index + 1}`;
          return (
            <Entry
              key={entry.key}
              schema={schema.items}
              path={childPath(path, entry.key)}
              entry={entry}
              name={name}
              index={index}
              count={value.length}
              isAdded={entry.key === addedKey}
              onChange={(next) => onChange(value.map((item) => (item.key === entry.key ? { ...item, value: next } : item)))}
              onMove={(step) => move(index, step)}
              onRemove={() => remove(entry, name)}
            />
          );
        })}
      </ol>
      <button
        type="button"
        className={ui.secondaryButton}
        onClick={() => {
          const entry = newEntry(schema.items);
          setAddedKey(entry.key);
          change([...value, entry]);
        }}
      >
        Add {itemTitle.toLowerCase()}
      </button>
    </>
  );
}

export function Field({ isSection, ...props }: FieldProps & { isSection?: boolean }) {
  const { schema, name, path, value, onChange } = props;
  const { errors } = useContext(FormContext);
  if (isSimple(schema)) return <SimpleField {...props} />;

  let content;
  if (isListSchema(schema)) {
    content = <List schema={schema} path={path} value={value as FormEntry[] | undefined} onChange={onChange} />;
  } else if (isObjectSchema(schema)) {
    content = (
      <>
        <Messages id={`${path}-error`} messages={errors[path]} />
        <ObjectFields schema={schema} path={path} value={value} onChange={onChange} />
      </>
    );
  } else content = <p className={ui.muted}>This kind of field can&apos;t be edited here. It is kept as it is.</p>;

  const Title = isSection ? "h2" : "h3";
  return (
    <section className={isSection ? styles.fields : `${styles.fields} ${styles.group}`} aria-label={schema.title ?? name}>
      <Title>{schema.title ?? name}</Title>
      {schema.description && <p className={`${styles.help} ${ui.muted}`}>{schema.description}</p>}
      {content}
    </section>
  );
}
