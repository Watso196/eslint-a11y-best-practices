"use strict";

module.exports = {
  meta: {
    type: "problem",
    docs: {
      description:
        "Warn against using placeholder attributes on input and textarea elements",
      category: "Accessibility",
      recommended: false,
      url: "https://accessibility-wiki.clarkinc.biz/placeholders/",
    },
    fixable: null,
    messages: {
      noPlaceholder:
        "Avoid using placeholder attributes on {{elementType}}s. Use persistent labels instead to avoid redundant or inconsistent announcements.",
    },
    schema: [
      {
        type: "object",
        properties: {
          includeComponents: {
            type: "array",
            items: {
              type: "string",
            },
            description:
              "Additional custom component names to check for placeholder attributes (e.g., ['SearchBox', 'EmailField', 'UserName'])",
          },
          excludeComponents: {
            type: "array",
            items: {
              type: "string",
            },
            description:
              "Component names to exclude from placeholder checking (e.g., ['AutocompleteInput', 'SearchInput'])",
          },
        },
        additionalProperties: false,
      },
    ],
  },

  create(context) {
    return {
      // Check JSX elements
      JSXOpeningElement(node) {
        const elementName = getElementName(node.name);

        // Check native input elements
        if (elementName === "input") {
          checkInputElement(node);
        }
        // Check native textarea elements
        else if (elementName === "textarea") {
          checkInputElement(node);
        }
        // Check custom Input/Textarea components (capitalized names)
        else if (elementName && isInputComponent(elementName)) {
          checkInputElement(node, true);
        }
      },

      // Also check regular HTML elements in case they're using vanilla JS/HTML
      Element(node) {
        if (node.tagName === "input") {
          checkInputElement(node);
        }
        if (node.tagName === "textarea") {
          checkInputElement(node);
        }
      },
    };

    function getElementName(nameNode) {
      if (!nameNode) return null;

      // Handle simple JSX identifiers like <Input>
      if (nameNode.type === "JSXIdentifier") {
        return nameNode.name;
      }

      // Handle JSX member expressions like <InputGroup.Input>
      if (nameNode.type === "JSXMemberExpression") {
        const object = getElementName(nameNode.object);
        const property = getElementName(nameNode.property);
        return object && property ? `${object}.${property}` : null;
      }

      return null;
    }

    function isInputComponent(elementName) {
      const options = context.options[0] || {};
      const includeComponents = options.includeComponents || [];
      const excludeComponents = options.excludeComponents || [];

      // Check if this component should be excluded
      if (excludeComponents.includes(elementName)) {
        return false;
      }

      // Check exact matches from configuration first
      if (includeComponents.includes(elementName)) {
        return true;
      }

      // Common patterns for custom input and textarea components
      const inputPatterns = [
        /^.*Input$/i, // Input, TextInput, FormInput, etc.
        /^Input.*$/i, // InputField, InputText, etc.
        /^.*\.Input$/i, // InputGroup.Input, Form.Input, etc.
        /^.*Textarea$/i, // Textarea, SomeTextarea, FormTextarea, etc.
        /^Textarea.*$/i, // TextareaField, TextareaInput, etc.
        /^.*\.Textarea$/i, // Form.Textarea, UI.Textarea, etc.
        /^.*TextArea$/i, // TextArea, SomeTextArea, FormTextArea, etc.
        /^TextArea.*$/i, // TextAreaField, etc.
      ];

      // Patterns for components that should be excluded (select-like components)
      // These are dropdown/select components where "placeholder" is more of a default value rather than a label.
      const excludePatterns = [
        /^.*Select.*$/i, // Select, SelectInput, ReactSelect, etc.
        /^.*Dropdown.*$/i, // Dropdown, DropdownMenu, etc.
        /^.*Picker$/i, // DatePicker, TimePicker, ColorPicker
        /^ComboBox$/i,
      ];

      // Check if it matches exclude patterns first
      if (excludePatterns.some((pattern) => pattern.test(elementName))) {
        return false;
      }

      return inputPatterns.some((pattern) => pattern.test(elementName));
    }

    function checkInputElement(node, isCustomComponent = false) {
      // Look for placeholder attribute
      const hasPlaceholder =
        node.attributes &&
        node.attributes.some((attr) => {
          const attrName = attr.name?.name || attr.name;
          return attrName === "placeholder";
        });

      // Get the type attribute to see what kind of input this is
      const typeAttr =
        node.attributes &&
        node.attributes.find((attr) => {
          return (
            attr.name && (attr.name.name === "type" || attr.name === "type")
          );
        });

      const inputType = typeAttr
        ? typeAttr.value && typeAttr.value.value
          ? typeAttr.value.value
          : "text"
        : "text";

      // Only check text-like inputs (not buttons, checkboxes, etc.)
      const textInputTypes = [
        "text",
        "email",
        "password",
        "search",
        "tel",
        "url",
        "number",
        "textarea",
      ];

      // For custom components, we assume they could be inputs if they have placeholder
      // For native inputs, we check the type
      const shouldReport = isCustomComponent
        ? hasPlaceholder
        : textInputTypes.includes(inputType) && hasPlaceholder;

      if (shouldReport) {
        const elementType = isCustomComponent ? "component" : "input element";
        context.report({
          node: node,
          messageId: "noPlaceholder",
          data: { elementType },
        });
      }
    }
  },
};
