/** @odoo-module **/

import { Component, onMounted, onWillUnmount, proxy, useProps, t } from "@odoo/owl";
import { patch } from "@web/core/utils/patch";
import { Dialog } from "@web/core/dialog/dialog";
import { usePos } from "@point_of_sale/app/hooks/pos_hook";
import { Navbar } from "@point_of_sale/app/components/navbar/navbar";

const SEARCH_LAYOUTS = {
    ru: {
        default: [
            "й ц у к е н г ш щ з х ъ",
            "ф ы в а п р о л д ж э",
            "{shift} я ч с м и т ь б ю",
            "{numbers} {lang} @ {space} {bksp} {done}",
        ],
        shift: [
            "Й Ц У К Е Н Г Ш Щ З Х Ъ",
            "Ф Ы В А П Р О Л Д Ж Э",
            "{shift} Я Ч С М И Т Ь Б Ю",
            "{numbers} {lang} @ {space} {bksp} {done}",
        ],
        numbers: [
            "1 2 3 4 5 6 7 8 9 0",
            "- / : ; ( ) ₽ & @",
            ". , ? ! + = % # *",
            "{letters} {lang} @ {space} {bksp} {done}",
        ],
    },
    en: {
        default: [
            "q w e r t y u i o p",
            "a s d f g h j k l",
            "{shift} z x c v b n m",
            "{numbers} {lang} @ {space} {bksp} {done}",
        ],
        shift: [
            "Q W E R T Y U I O P",
            "A S D F G H J K L",
            "{shift} Z X C V B N M",
            "{numbers} {lang} @ {space} {bksp} {done}",
        ],
        numbers: [
            "1 2 3 4 5 6 7 8 9 0",
            "- / : ; ( ) $ & @",
            ". , ? ! + = % # *",
            "{letters} {lang} @ {space} {bksp} {done}",
        ],
    },
};

export class ProductSearchKeyboard extends Component {
    static template = "pos_retail_ui.ProductSearchKeyboard";
    static components = { Dialog };
    props = useProps({ close: t.function() });

    setup() {
        this.pos = usePos();
        this.keyboard = null;
        this.state = proxy({
            value: this.pos.searchProductWord || "",
            layout: "ru",
            layoutName: "default",
        });
        onMounted(() => this.mountKeyboard());
        onWillUnmount(() => this.keyboard?.destroy());
    }

    mountKeyboard() {
        const Keyboard = globalThis.SimpleKeyboard?.default || globalThis.SimpleKeyboard;
        if (!Keyboard) {
            throw new Error("simple-keyboard library is not loaded");
        }
        this.keyboard = new Keyboard(".retail-simple-keyboard", {
            layout: SEARCH_LAYOUTS[this.state.layout],
            layoutName: this.state.layoutName,
            theme: "hg-theme-default retail-hg-theme",
            useButtonTag: true,
            preventMouseDownDefault: true,
            disableCaretPositioning: true,
            mergeDisplay: true,
            display: this.getDisplayLabels(),
            buttonTheme: [
                { class: "retail-hg-language", buttons: "{lang}" },
                { class: "retail-hg-shift", buttons: "{shift}" },
                { class: "retail-hg-mode", buttons: "{numbers} {letters}" },
                { class: "retail-hg-space", buttons: "{space}" },
                { class: "retail-hg-done", buttons: "{done}" },
                { class: "retail-hg-backspace", buttons: "{bksp}" },
            ],
            onChange: (value) => this.updateSearch(value),
            onKeyPress: (button) => this.onKeyPress(button),
        });
        this.keyboard.setInput(this.state.value);
    }

    getDisplayLabels() {
        return {
            "{bksp}": "⌫",
            "{shift}": "⇧",
            "{numbers}": "123",
            "{letters}": this.state.layout === "ru" ? "АБВ" : "ABC",
            "{lang}": "🌐",
            "{space}": "\u00a0",
            "{done}": "↵",
        };
    }

    updateSearch(value) {
        this.state.value = value;
        this.pos.searchProductWord = value;
    }

    onKeyPress(button) {
        if (button === "{lang}") {
            this.state.layout = this.state.layout === "ru" ? "en" : "ru";
            this.keyboard.setOptions({
                layout: SEARCH_LAYOUTS[this.state.layout],
                layoutName: this.state.layoutName,
                display: this.getDisplayLabels(),
            });
        } else if (button === "{shift}") {
            this.state.layoutName = this.state.layoutName === "shift" ? "default" : "shift";
            this.keyboard.setOptions({ layoutName: this.state.layoutName });
        } else if (button === "{numbers}") {
            this.state.layoutName = "numbers";
            this.keyboard.setOptions({ layoutName: "numbers" });
        } else if (button === "{letters}") {
            this.state.layoutName = "default";
            this.keyboard.setOptions({ layoutName: "default" });
        } else if (button === "{done}") {
            this.closeSearch();
        }
    }

    get products() {
        if (!this.state.value.trim()) {
            return [];
        }
        return this.pos.productsToDisplay.slice(0, 40);
    }

    getProductName(product) {
        return product.displayName || product.name;
    }

    getProductPrice(product) {
        return this.pos.formatCurrency(product.list_price || 0);
    }

    async selectProduct(product) {
        if (!(await this.pos.canAddProductToCurrentOrder(product))) {
            return;
        }
        const line = await this.pos.addLineToCurrentOrder({ product_tmpl_id: product });
        if (line) {
            this.closeSearch();
        }
    }

    closeSearch() {
        this.pos.searchProductWord = "";
        this.props.close();
    }

    clear() {
        this.keyboard?.clearInput();
        this.updateSearch("");
    }
}

patch(Navbar.prototype, {
    openProductSearchKeyboard() {
        this.dialog.add(ProductSearchKeyboard);
    },
});
