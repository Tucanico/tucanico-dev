"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { childPath, countErrors, idsOf, newEntry } from "./form";
import { idKeyOf, isListSchema, isObjectSchema, labelOf } from "./schema";
import styles from "./content.module.css";
import ui from "../ui.module.css";

export const FormContext = createContext(null);

const isSimple = (schema) =>
  Boolean(schema.enum || schema["x-ref"]) || ["string", "integer", "number", "boolean"].includes(schema.type);

function Messages({ id, messages }) {
  if (!messages) return null;
  return (
    <p id={id} className={`${styles.help} ${ui.error}`}>
      {messages.join(". ")}
    </p>
  );
}

function Picker({ options, value, onChange, ...props }) {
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

function Input({ schema, value, onChange, isLocked, ...props }) {
  const { schema: root, form, examples } = useContext(FormContext);

  if (schema.enum || schema["x-ref"]) {
    const options = schema.enum ?? idsOf(root, form, schema["x-ref"]);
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
      value: value ?? "",
      onChange: (event) => onChange(event.target.value),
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
      value={value ?? ""}
      onChange={(event) => onChange(event.target.value === "" ? "" : Number(event.target.value))}
    />
  );
}

function SimpleField({ schema, name, path, value, onChange, isLocked, label }) {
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

function ObjectFields({ schema, path, value, onChange, isNew }) {
  return Object.entries(schema.properties).map(([name, property]) => (
    <Field
      key={name}
      schema={property}
      name={name}
      path={childPath(path, name)}
      value={value?.[name]}
      isLocked={Boolean(property["x-locked"]) && !isNew}
      onChange={(next) => {
        const rest = { ...value };
        // A field that is not required and gets emptied leaves the file.
        if (next === "" && !schema.required?.includes(name)) delete rest[name];
        else rest[name] = next;
        onChange(rest);
      }}
    />
  ));
}

function EntryButtons({ name, index, count, onMove, onRemove }) {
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

function Entry({ schema, path, entry, name, isAdded, onChange, ...buttons }) {
  const { errors } = useContext(FormContext);
  const [isOpen, setIsOpen] = useState(isAdded);
  const ref = useRef(null);
  const count = countErrors(errors, path);
  const isFolding = isObjectSchema(schema);
  const id = isFolding && entry.value[idKeyOf(schema)];

  useEffect(() => {
    if (isAdded) ref.current.querySelector("input, select, textarea")?.focus();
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

function List({ schema, path, value = [], onChange }) {
  const { errors, clearErrors, requestRemoval } = useContext(FormContext);
  const [addedKey, setAddedKey] = useState(null);
  const itemTitle = schema.items.title ?? "Entry";

  function change(next) {
    clearErrors(path);
    onChange(next);
  }

  function move(index, step) {
    const next = [...value];
    [next[index], next[index + step]] = [next[index + step], next[index]];
    change(next);
  }

  function remove(entry, name) {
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

export function Field({ isSection, ...props }) {
  const { schema, name, path, value, onChange } = props;
  const { errors } = useContext(FormContext);
  if (isSimple(schema)) return <SimpleField {...props} />;

  let content;
  if (isListSchema(schema)) content = <List schema={schema} path={path} value={value} onChange={onChange} />;
  else if (isObjectSchema(schema)) {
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
