"use client";

import type * as React from "react";
import * as ButtonPrimitives from "react-aria-components/Button";
import { composeRenderProps } from "react-aria-components/composeRenderProps";
import * as LinkPrimitives from "react-aria-components/Link";

import { buttonStyles, type ButtonVariants } from "@/components/ui/button-styles";
import { Loader } from "@/components/ui/loader";

const truncateLabel = (children: React.ReactNode) =>
  typeof children === "string" ? <span className="truncate">{children}</span> : children;

/* -------------------------------------------------------------------------- */

interface ButtonProps
  extends React.ComponentProps<typeof ButtonPrimitives.Button>, ButtonVariants {}

const Button = ({ variant, size, isIconOnly, className, children, ...props }: ButtonProps) => {
  const renderChildren = composeRenderProps(children, (children, { isPending }) => (
    <>
      {isPending && (
        <Loader
          data-spinner=""
          aria-label="loading"
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2"
        />
      )}
      {truncateLabel(children)}
    </>
  ));

  return (
    <ButtonPrimitives.Button
      data-button=""
      data-icon-only={isIconOnly ? "" : undefined}
      className={composeRenderProps(className, (className) =>
        buttonStyles({ variant, size, isIconOnly, className }),
      )}
      {...props}
      // Wrapping undefined children would override context-injected children (e.g. a swatch).
      {...(children === undefined ? {} : { children: renderChildren })}
    />
  );
};

/* -------------------------------------------------------------------------- */

interface LinkButtonProps
  extends React.ComponentProps<typeof LinkPrimitives.Link>, ButtonVariants {}

const LinkButton = ({
  variant,
  size,
  isIconOnly,
  className,
  children,
  ...props
}: LinkButtonProps) => {
  return (
    <LinkPrimitives.Link
      data-button=""
      data-icon-only={isIconOnly ? "" : undefined}
      className={composeRenderProps(className, (className) =>
        buttonStyles({ variant, size, isIconOnly, className }),
      )}
      {...props}
    >
      {composeRenderProps(children, truncateLabel)}
    </LinkPrimitives.Link>
  );
};

/* -------------------------------------------------------------------------- */

export type { ButtonProps, LinkButtonProps };
export { Button, LinkButton, buttonStyles };
