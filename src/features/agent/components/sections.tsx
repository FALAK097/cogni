import type { Dispatch, SetStateAction } from "react";

import { Plus, Trash2, X } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  type VisitorCaptureTriggerMode,
  type VisitorCustomFieldType,
  type VisitorFieldKey,
  type VisitorFieldRule,
} from "@/features/widget/domain";
import {
  AGENT_HEX_FIELDS,
  AGENT_MAX_CUSTOM_FIELDS,
  CUSTOM_FIELD_TYPE_OPTIONS,
  VISITOR_FIELD_KEYS,
  VISITOR_FIELD_LABELS,
  emptyCustomField,
  type AgentFormState,
  type ColorFieldKey,
  type CustomFieldDraft,
  type VisitorCaptureDraft,
} from "@/features/agent/form-types";
import {
  ColorField,
  Field,
  FieldGroup,
  Segmented,
  insetInputClass,
  tonalInputClass,
  tonalTextareaClass,
} from "@/features/agent/components/field-controls";
import { cn } from "@/lib/utils";

type SectionProps = {
  form: AgentFormState;
  setForm: Dispatch<SetStateAction<AgentFormState>>;
  canManage: boolean;
};

const AVATAR_STYLE_OPTIONS = [
  { value: "WINKFOLD" as const, label: "Winkfold avatar" },
  { value: "LOGO" as const, label: "Logo" },
];

const POSITION_OPTIONS = [
  { value: "bottom-left" as const, label: "Bottom left" },
  { value: "bottom-right" as const, label: "Bottom right" },
];

const TRIGGER_MODE_OPTIONS: readonly { value: VisitorCaptureTriggerMode; label: string }[] = [
  { value: "ON_FIRST_CONVO", label: "First convo" },
  { value: "AFTER_N_MESSAGES", label: "After N messages" },
  { value: "ON_INTENT", label: "On intent" },
];

export function IdentitySection({ form, setForm, canManage }: SectionProps) {
  return (
    <section
      aria-labelledby="agent-identity-heading"
      className="space-y-4 rounded-2xl bg-surface-subtle p-4 sm:p-5"
    >
      <h2
        id="agent-identity-heading"
        className="font-display text-base font-semibold text-foreground"
      >
        Identity
      </h2>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Display name" htmlFor="agent-display-name">
          <Input
            id="agent-display-name"
            value={form.displayName}
            disabled={!canManage}
            onChange={(event) => setForm((prev) => ({ ...prev, displayName: event.target.value }))}
            placeholder="Rooftop Assistant"
            className={tonalInputClass}
          />
        </Field>
        <Field label="Input placeholder" htmlFor="agent-input-placeholder">
          <Input
            id="agent-input-placeholder"
            value={form.inputPlaceholder}
            disabled={!canManage}
            onChange={(event) =>
              setForm((prev) => ({ ...prev, inputPlaceholder: event.target.value }))
            }
            placeholder="Ask a question…"
            className={tonalInputClass}
          />
        </Field>
      </div>

      <Field label="Welcome message" htmlFor="agent-welcome-message">
        <Textarea
          id="agent-welcome-message"
          rows={2}
          value={form.welcomeMessage}
          disabled={!canManage}
          onChange={(event) => setForm((prev) => ({ ...prev, welcomeMessage: event.target.value }))}
          placeholder="Hi! How can we help?"
          className={tonalTextareaClass}
        />
      </Field>

      <Field label="Instructions" htmlFor="agent-instructions">
        <Textarea
          id="agent-instructions"
          rows={4}
          value={form.instructions}
          disabled={!canManage}
          onChange={(event) => setForm((prev) => ({ ...prev, instructions: event.target.value }))}
          placeholder="Answer clearly and only use information you know is reliable."
          className={tonalTextareaClass}
        />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Escalation keywords" htmlFor="agent-escalation-keywords">
          <Input
            id="agent-escalation-keywords"
            value={form.escalationKeywords}
            disabled={!canManage}
            onChange={(event) =>
              setForm((prev) => ({ ...prev, escalationKeywords: event.target.value }))
            }
            placeholder="human, agent, person"
            className={tonalInputClass}
          />
        </Field>

        <div className="grid grid-cols-[minmax(0,1fr)_5rem] gap-2">
          <Field label="Emergency phone" htmlFor="agent-emergency-phone">
            <Input
              id="agent-emergency-phone"
              type="tel"
              inputMode="tel"
              value={form.emergencyPhone}
              disabled={!canManage}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, emergencyPhone: event.target.value }))
              }
              placeholder="+1 555 010 0100"
              className={tonalInputClass}
            />
          </Field>
          <Field label="Country" htmlFor="agent-country-code">
            <Input
              id="agent-country-code"
              value={form.defaultCountryCode}
              disabled={!canManage}
              maxLength={2}
              autoCapitalize="characters"
              onChange={(event) =>
                setForm((prev) => ({
                  ...prev,
                  defaultCountryCode: event.target.value.toUpperCase(),
                }))
              }
              placeholder="US"
              className={cn(tonalInputClass, "px-2 text-center font-mono uppercase")}
            />
          </Field>
        </div>
      </div>

      <div className="space-y-2">
        <span className="block text-xs font-medium text-muted-foreground">Starter prompts</span>
        <div className="grid gap-2 sm:grid-cols-2">
          {form.starterPrompts.map((prompt, index) => (
            <Input
              key={index}
              id={`agent-starter-${index}`}
              value={prompt}
              disabled={!canManage}
              aria-label={`Starter prompt ${index + 1}`}
              onChange={(event) =>
                setForm((prev) => ({
                  ...prev,
                  starterPrompts: prev.starterPrompts.map((item, itemIndex) =>
                    itemIndex === index ? event.target.value : item,
                  ),
                }))
              }
              placeholder={`Prompt ${index + 1}`}
              className={tonalInputClass}
            />
          ))}
        </div>
      </div>
    </section>
  );
}

export function AppearanceSection({ form, setForm, canManage }: SectionProps) {
  function setColor(key: ColorFieldKey, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  return (
    <section
      aria-labelledby="agent-appearance-heading"
      className="space-y-4 rounded-2xl bg-surface-subtle p-4 sm:p-5"
    >
      <h2
        id="agent-appearance-heading"
        className="font-display text-base font-semibold text-foreground"
      >
        Appearance
      </h2>

      <div className="grid gap-3 sm:grid-cols-2">
        {AGENT_HEX_FIELDS.map((field) => (
          <ColorField
            key={field.key}
            id={`agent-color-${field.key}`}
            label={field.label}
            value={form[field.key]}
            disabled={!canManage}
            onChange={(value) => setColor(field.key, value)}
          />
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <FieldGroup label="Avatar">
          <Segmented
            ariaLabel="Avatar style"
            value={form.avatarStyle}
            options={AVATAR_STYLE_OPTIONS}
            disabled={!canManage}
            onChange={(value) => setForm((prev) => ({ ...prev, avatarStyle: value }))}
          />
        </FieldGroup>
        <FieldGroup label="Position">
          <Segmented
            ariaLabel="Widget position"
            value={form.position}
            options={POSITION_OPTIONS}
            disabled={!canManage}
            onChange={(value) => setForm((prev) => ({ ...prev, position: value }))}
          />
        </FieldGroup>
      </div>

      {form.avatarStyle === "LOGO" && (
        <Field label="Logo URL" htmlFor="agent-logo-url">
          <Input
            id="agent-logo-url"
            inputMode="url"
            value={form.logoUrl}
            disabled={!canManage}
            onChange={(event) => setForm((prev) => ({ ...prev, logoUrl: event.target.value }))}
            placeholder="https://example.com/logo.png"
            className={tonalInputClass}
          />
        </Field>
      )}

      <div className="flex min-h-11 items-center justify-between gap-3">
        <Label htmlFor="agent-openui" className="text-sm font-medium text-foreground">
          OpenUI
        </Label>
        <Switch
          id="agent-openui"
          checked={form.openUiEnabled}
          disabled={!canManage}
          onCheckedChange={(checked) => setForm((prev) => ({ ...prev, openUiEnabled: checked }))}
        />
      </div>
    </section>
  );
}

export function VisitorIntakeSection({ form, setForm, canManage }: SectionProps) {
  const capture = form.visitorCapture;

  function updateVisitor(updater: (prev: VisitorCaptureDraft) => VisitorCaptureDraft) {
    setForm((prev) => ({ ...prev, visitorCapture: updater(prev.visitorCapture) }));
  }

  function updateFieldRule(key: VisitorFieldKey, patch: Partial<VisitorFieldRule>) {
    updateVisitor((prev) => ({
      ...prev,
      fields: {
        ...prev.fields,
        [key]: { ...prev.fields[key], ...patch },
      },
    }));
  }

  function addCustomField() {
    updateVisitor((prev) =>
      prev.customFields.length >= AGENT_MAX_CUSTOM_FIELDS
        ? prev
        : { ...prev, customFields: [...prev.customFields, emptyCustomField()] },
    );
  }

  function updateCustomField(index: number, patch: Partial<CustomFieldDraft>) {
    updateVisitor((prev) => ({
      ...prev,
      customFields: prev.customFields.map((field, fieldIndex) =>
        fieldIndex === index ? { ...field, ...patch } : field,
      ),
    }));
  }

  function removeCustomField(index: number) {
    updateVisitor((prev) => ({
      ...prev,
      customFields: prev.customFields.filter((_, fieldIndex) => fieldIndex !== index),
    }));
  }

  return (
    <section
      aria-labelledby="agent-intake-heading"
      className="space-y-4 rounded-2xl bg-surface-subtle p-4 sm:p-5"
    >
      <h2
        id="agent-intake-heading"
        className="font-display text-base font-semibold text-foreground"
      >
        Visitor intake
      </h2>

      <div className="flex min-h-11 items-center justify-between gap-3">
        <Label htmlFor="agent-lead-capture" className="text-sm font-medium text-foreground">
          Lead capture
        </Label>
        <Switch
          id="agent-lead-capture"
          checked={form.enableLeadCapture}
          disabled={!canManage}
          onCheckedChange={(checked) =>
            setForm((prev) => ({ ...prev, enableLeadCapture: checked }))
          }
        />
      </div>

      <FieldGroup label="Trigger">
        <Segmented
          ariaLabel="Intake trigger"
          value={capture.triggerMode}
          options={TRIGGER_MODE_OPTIONS}
          disabled={!canManage}
          columns={3}
          onChange={(value) => updateVisitor((prev) => ({ ...prev, triggerMode: value }))}
        />
      </FieldGroup>

      {capture.triggerMode === "AFTER_N_MESSAGES" && (
        <Field label="Message threshold" htmlFor="agent-message-threshold" className="max-w-36">
          <Input
            id="agent-message-threshold"
            type="number"
            min={1}
            max={10}
            value={capture.messageThreshold}
            disabled={!canManage}
            onChange={(event) => {
              const parsed = Number(event.target.value);
              updateVisitor((prev) => ({
                ...prev,
                messageThreshold: Number.isFinite(parsed) ? parsed : prev.messageThreshold,
              }));
            }}
            className={cn(tonalInputClass, "tabular-nums")}
          />
        </Field>
      )}

      {capture.triggerMode === "ON_INTENT" && (
        <Field label="Intent keywords" htmlFor="agent-intent-keywords">
          <Input
            id="agent-intent-keywords"
            value={capture.intentKeywordsText}
            disabled={!canManage}
            onChange={(event) =>
              updateVisitor((prev) => ({ ...prev, intentKeywordsText: event.target.value }))
            }
            placeholder="quote, estimate, book, schedule"
            className={tonalInputClass}
          />
        </Field>
      )}

      <div className="space-y-2">
        <span className="block text-xs font-medium text-muted-foreground">Fields</span>
        <div className="space-y-1.5">
          {VISITOR_FIELD_KEYS.map((key) => {
            const rule = capture.fields[key];
            const label = VISITOR_FIELD_LABELS[key];
            return (
              <div
                key={key}
                className="flex min-h-11 flex-wrap items-center justify-between gap-2 rounded-xl bg-background px-3.5 py-2 sm:min-h-10"
              >
                <span className="text-sm font-medium text-foreground">{label}</span>
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Switch
                      size="sm"
                      checked={rule.enabled}
                      disabled={!canManage}
                      aria-label={`${label} enabled`}
                      onCheckedChange={(checked) =>
                        updateFieldRule(key, {
                          enabled: checked,
                          required: checked ? rule.required : false,
                        })
                      }
                    />
                    <span>Enabled</span>
                  </div>
                  <div
                    className={cn(
                      "flex items-center gap-2 text-xs",
                      rule.enabled ? "text-muted-foreground" : "text-muted-foreground/50",
                    )}
                  >
                    <Switch
                      size="sm"
                      checked={rule.enabled && rule.required}
                      disabled={!canManage || !rule.enabled}
                      aria-label={`${label} required`}
                      onCheckedChange={(checked) => updateFieldRule(key, { required: checked })}
                    />
                    <span>Required</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-muted-foreground">Custom fields</span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={!canManage || capture.customFields.length >= AGENT_MAX_CUSTOM_FIELDS}
            onClick={addCustomField}
            className="min-h-11 gap-1.5 rounded-lg bg-background px-2.5 text-xs font-medium text-foreground hover:bg-muted sm:min-h-8"
          >
            <Plus className="size-3.5" />
            Add field
          </Button>
        </div>

        {capture.customFields.length > 0 && (
          <div className="space-y-2">
            {capture.customFields.map((field, index) => (
              <div key={index} className="space-y-2 rounded-xl bg-background p-3">
                <div className="grid gap-2 sm:grid-cols-2">
                  <Input
                    value={field.key}
                    disabled={!canManage}
                    aria-label={`Custom field ${index + 1} key`}
                    placeholder="Key"
                    onChange={(event) => updateCustomField(index, { key: event.target.value })}
                    className={insetInputClass}
                  />
                  <Input
                    value={field.label}
                    disabled={!canManage}
                    aria-label={`Custom field ${index + 1} label`}
                    placeholder="Label"
                    onChange={(event) => updateCustomField(index, { label: event.target.value })}
                    className={insetInputClass}
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Select
                    value={field.type}
                    items={CUSTOM_FIELD_TYPE_OPTIONS}
                    disabled={!canManage}
                    onValueChange={(value) => {
                      if (typeof value === "string") {
                        updateCustomField(index, { type: value as VisitorCustomFieldType });
                      }
                    }}
                  >
                    <SelectTrigger
                      aria-label={`Custom field ${index + 1} type`}
                      className="h-11 w-full min-w-0 rounded-xl border-0 bg-muted px-3.5 text-base shadow-none focus-visible:border-transparent focus-visible:ring-2 focus-visible:ring-ring data-[size=default]:h-11 sm:h-9 sm:w-40 sm:text-sm sm:data-[size=default]:h-9"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl bg-popover shadow-none ring-0">
                      {CUSTOM_FIELD_TYPE_OPTIONS.map((option) => (
                        <SelectItem
                          key={option.value}
                          value={option.value}
                          className="min-h-11 sm:min-h-8"
                        >
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Switch
                        size="sm"
                        checked={field.required}
                        disabled={!canManage}
                        aria-label={`Custom field ${index + 1} required`}
                        onCheckedChange={(checked) =>
                          updateCustomField(index, { required: checked })
                        }
                      />
                      <span>Required</span>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Remove custom field ${index + 1}`}
                      disabled={!canManage}
                      onClick={() => removeCustomField(index)}
                      className="size-11 min-h-11 min-w-11 rounded-lg text-muted-foreground hover:bg-muted hover:text-destructive sm:size-8 sm:min-h-8 sm:min-w-8"
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </div>

                {field.type === "select" && (
                  <Input
                    value={field.optionsText}
                    disabled={!canManage}
                    aria-label={`Custom field ${index + 1} options`}
                    placeholder="Option one, Option two"
                    onChange={(event) =>
                      updateCustomField(index, { optionsText: event.target.value })
                    }
                    className={insetInputClass}
                  />
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

export function DomainsSection({
  form,
  canManage,
  domainDraft,
  onDomainDraftChange,
  onAddDomain,
  onRemoveDomain,
}: Pick<SectionProps, "form" | "canManage"> & {
  domainDraft: string;
  onDomainDraftChange: (value: string) => void;
  onAddDomain: () => void;
  onRemoveDomain: (domain: string) => void;
}) {
  return (
    <section
      aria-labelledby="agent-domains-heading"
      className="space-y-4 rounded-2xl bg-surface-subtle p-4 sm:p-5"
    >
      <h2
        id="agent-domains-heading"
        className="font-display text-base font-semibold text-foreground"
      >
        Domains
      </h2>

      {form.authorizedDomains.length > 0 && (
        <ul className="space-y-1.5">
          {form.authorizedDomains.map((domain) => (
            <li
              key={domain}
              className="flex min-h-11 items-center justify-between gap-2 rounded-xl bg-background px-3.5 py-1.5 sm:min-h-10"
            >
              <span className="min-w-0 truncate font-mono text-sm text-foreground">{domain}</span>
              <span className="shrink-0 text-xs text-muted-foreground">
                {domain.startsWith("*.") ? "Subdomains only" : "Exact host"}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Remove ${domain}`}
                disabled={!canManage}
                onClick={() => onRemoveDomain(domain)}
                className="size-11 min-h-11 min-w-11 shrink-0 rounded-lg text-muted-foreground hover:bg-muted hover:text-destructive sm:size-8 sm:min-h-8 sm:min-w-8"
              >
                <X className="size-4" />
              </Button>
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          id="agent-domain-input"
          value={domainDraft}
          disabled={!canManage}
          aria-label="Add domain"
          onChange={(event) => onDomainDraftChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              onAddDomain();
            }
          }}
          placeholder="example.com or *.example.com"
          spellCheck={false}
          autoCapitalize="none"
          className={cn(tonalInputClass, "min-w-0 flex-1")}
        />
        <Button
          type="button"
          variant="secondary"
          disabled={!canManage || !domainDraft.trim()}
          onClick={onAddDomain}
          className="min-h-11 shrink-0 gap-1.5 rounded-xl px-4 transition-[background-color,transform] duration-150 ease-out active:scale-[0.97] sm:min-h-9 sm:px-3"
        >
          <Plus className="size-4" />
          Add
        </Button>
      </div>
    </section>
  );
}
