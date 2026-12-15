(function() {
    console.log("=== WhatsApp Share Script Initialized ===");

    function getActivePrintFormat(doctype) {
        const inp = document.querySelector('input[data-fieldname="print_format"]');
        if (inp && inp.value && inp.value.trim()) {
            return inp.value.trim();
        }

        const pv = (cur_page && cur_page.page && cur_page.page.print_view) || (cur_frm && cur_frm.print_preview);
        if (pv) {
            if (typeof pv.selected_format === "function" && pv.selected_format()) {
                return pv.selected_format();
            }
            if (pv.print_format_field && typeof pv.print_format_field.get_value === "function" && pv.print_format_field.get_value()) {
                return pv.print_format_field.get_value();
            }
        }

        if (doctype && frappe.model && frappe.model.user_settings) {
            const us = frappe.model.user_settings.get(doctype);
            if (us && us.print_format) {
                return us.print_format;
            }
        }

        return "Standard";
    }

    function forceWhatsAppButton() {
        const targetToolbar = document.querySelector('.page-container[data-page-route="print"] .page-actions');

        if (targetToolbar) {
            if (document.querySelector('.btn-whatsapp-share')) {
                return;
            }

            const btnHtml = `
                <button class="btn btn-success btn-sm custom-btn btn-whatsapp-share" style="margin-left: 5px;">
                    <i class="fa fa-whatsapp" style="margin-right: 5px;"></i> ${__("Share via WhatsApp")}
                </button>
            `;

            $(targetToolbar).append(btnHtml);

            $('.btn-whatsapp-share').on('click', async function() {
                const routeParts = frappe.get_route() || [];
                const doctype = routeParts[1];
                const docname = routeParts[2];
                const print_format = getActivePrintFormat(doctype);

                if (!doctype || !docname) {
                    frappe.msgprint(__("Could not read Document details. Please toggle Print Format or reload page."));
                    return;
                }

                const pdf_url = `/api/method/frappe.utils.print_format.download_pdf?doctype=${encodeURIComponent(doctype)}&name=${encodeURIComponent(docname)}&format=${encodeURIComponent(print_format)}&no_letterhead=0`;

                try {
                    frappe.show_alert({ message: __("Compiling {0} PDF...", [print_format]), color: "blue" });

                    const response = await fetch(pdf_url);
                    if (!response.ok) throw new Error("Server failed to compile PDF.");

                    const blob = await response.blob();
                    const safe_pf = print_format.replace(/[^a-zA-Z0-9_-]/g, "_");
                    const file = new File([blob], `${docname}_${safe_pf}.pdf`, { type: "application/pdf" });

                    if (navigator.canShare && navigator.canShare({ files: [file] })) {
                        await navigator.share({
                            files: [file],
                            title: `${print_format} - ${docname}`,
                            text: `Attached: ${print_format} (${docname})`
                        });
                    } else {
                        window.open(pdf_url, "_blank");
                        frappe.msgprint(__("PDF downloaded ({0}). Attach it in WhatsApp.", [print_format]));
                    }
                } catch (err) {
                    frappe.msgprint(__("Error generating file asset: ") + err.message);
                }
            });
        }
    }

    $(document).on('page-change', function() {
        setTimeout(forceWhatsAppButton, 300);
    });

    const viewObserver = new MutationObserver(() => forceWhatsAppButton());
    viewObserver.observe(document.body, { childList: true, subtree: true });
})();
