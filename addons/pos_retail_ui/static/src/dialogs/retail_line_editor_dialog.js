/** @odoo-module **/

import { Component, onWillUnmount, proxy, t, useProps } from "@odoo/owl";
import { Dialog } from "@web/core/dialog/dialog";

export class RetailLineEditorDialog extends Component {
    static template = "pos_retail_ui.RetailLineEditorDialog";
    static components = { Dialog };
    props = useProps({
        close: t.function(),
        productName: t.string().optional(""),
        getButtons: t.function(),
        getMode: t.function(),
        getCurrentValue: t.function(),
        onMode: t.function(),
        onValue: t.function(),
        onRemove: t.function(),
        onClose: t.function().optional(),
    });

    setup() {
        this.state = proxy({ revision: 0, input: "", hasInput: false });
        onWillUnmount(() => this.props.onClose?.());
    }

    async onNumpadClick(buttonValue) {
        if (["quantity", "discount", "price"].includes(buttonValue)) {
            this.props.onMode(buttonValue);
            this.state.input = "";
            this.state.hasInput = false;
            this.state.revision++;
            return;
        }

        if (buttonValue === "Backspace") {
            if (!this.state.hasInput) {
                this.props.onRemove();
                this.props.close();
                return;
            }
            this.state.input = this.state.input.slice(0, -1);
            if (!this.state.input || this.state.input === "-") {
                this.state.input = "";
                this.state.hasInput = false;
                this.state.revision++;
                return;
            }
        } else if (buttonValue === "-") {
            this.state.input = this.state.input.startsWith("-")
                ? this.state.input.slice(1)
                : `-${this.state.input || "0"}`;
            this.state.hasInput = true;
        } else if ([".", ","].includes(buttonValue)) {
            if (!this.state.hasInput) {
                this.state.input = `0${buttonValue}`;
                this.state.hasInput = true;
            } else if (!this.state.input.includes(".") && !this.state.input.includes(",")) {
                this.state.input += buttonValue;
            }
        } else {
            this.state.input = this.state.hasInput ? `${this.state.input}${buttonValue}` : buttonValue;
            this.state.hasInput = true;
        }

        await this.props.onValue(this.state.input);
        this.state.revision++;
    }

    get modeButtons() {
        return this.props
            .getButtons()
            .filter(
                (button) =>
                    ["quantity", "discount", "price"].includes(button.value) &&
                    !button.disabled
            );
    }

    get numericButtons() {
        return this.props
            .getButtons()
            .filter((button) => /^\d$/.test(button.value));
    }

    get utilityButtons() {
        return this.props
            .getButtons()
            .filter(
                (button) =>
                    !["quantity", "discount", "price"].includes(button.value) &&
                    !/^\d$/.test(button.value)
            );
    }

    get modeLabel() {
        return {
            quantity: "Количество",
            discount: "Скидка",
            price: "Цена",
        }[this.props.getMode()] || "Значение";
    }

    get displayValue() {
        return this.state.hasInput ? this.state.input : this.props.getCurrentValue();
    }
}
