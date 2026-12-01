(() => {
  const form = document.getElementById("draw-form");
  const methods = document.getElementById("proof-methods");
  const uploadChoice = form.querySelector('input[value="upload"]');
  const linkChoice = form.querySelector('input[value="link"]');
  const fileField = document.getElementById("file-field");
  const linkField = document.getElementById("link-field");
  const fileInput = document.getElementById("draw-file");
  const linkInput = document.getElementById("draw-link");
  const button = form.querySelector('button[type="submit"]');
  const status = document.getElementById("draw-status");
  const thanks = document.getElementById("draw-thanks");
  const maxBytes = 10_000_000;
  let uploadNonce = crypto.randomUUID();

  function updateProofMethod() {
    const useUpload = uploadChoice.checked;
    fileField.hidden = !useUpload;
    fileInput.disabled = !useUpload;
    fileInput.required = useUpload;
    linkField.hidden = useUpload;
    linkInput.disabled = useUpload;
    linkInput.required = !useUpload;
  }

  function validateFile() {
    const file = fileInput.files[0];
    let message = "";
    if (file && file.size === 0) {
      message = "That file is empty. Please choose your receipt again.";
    } else if (file && file.size > maxBytes) {
      message = "Choose a file of 10 MB or less.";
    } else if (file) {
      const types = fileInput.accept.split(",");
      const name = file.name.toLowerCase();
      const recognised = types.includes(file.type) || types.some(type => type.startsWith(".") && name.endsWith(type));
      if (!recognised) message = "Choose a JPG, PNG, WebP, HEIC, HEIF or PDF file.";
    }
    fileInput.setCustomValidity(message);
  }

  methods.hidden = false;
  uploadChoice.checked = true;
  updateProofMethod();
  methods.addEventListener("change", updateProofMethod);
  fileInput.addEventListener("change", () => {
    uploadNonce = crypto.randomUUID();
    validateFile();
  });

  async function uploadReceipt(file) {
    const response = await fetch(form.dataset.uploadUrl, {
      method: "POST",
      headers: {
        "Content-Type": file.type || "application/octet-stream",
        "X-Receipt-Nonce": uploadNonce
      },
      body: file
    });
    const result = await response.json().catch(() => null);
    if (!response.ok || !result || !result.receipt_url) {
      const messages = {
        rate_limit: "Too many upload attempts. Please wait a minute and try again.",
        too_large: "Your receipt is too large. Please choose a file under 10 MB.",
        file_type: "That file could not be recognised. Please use a JPG, PNG, WebP, HEIC, HEIF or PDF.",
        storage_unavailable: "Receipt storage is temporarily unavailable. Your entry has not been sent; please try again shortly."
      };
      throw new Error(messages[result?.error] || "We couldn't upload your receipt securely. Your entry has not been sent; please try again.");
    }
    return result.receipt_url;
  }

  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (button.disabled) return;
    validateFile();
    if (!form.reportValidity()) return;

    const file = uploadChoice.checked ? fileInput.files[0] : null;
    if (uploadChoice.checked && !file) {
      fileInput.setCustomValidity("Please choose your receipt.");
      fileInput.reportValidity();
      return;
    }

    button.disabled = true;
    status.classList.remove("error");
    status.textContent = file ? "Uploading your receipt securely…" : "Sending your entry…";

    try {
      const data = new FormData(form);
      data.delete("attachment");
      let receiptUrl = "";
      if (file) {
        receiptUrl = await uploadReceipt(file);
        data.set("receipt_link", receiptUrl);
        data.set("proof_method", "private_upload");
      } else {
        const receiptLink = linkInput.value.trim();
        if (!/^https:\/\//i.test(receiptLink)) throw new Error("Please enter a secure HTTPS receipt link.");
        data.set("receipt_link", receiptLink);
      }

      status.textContent = "Sending your entry…";
      const response = await fetch(form.action, {
        method: "POST",
        headers: { Accept: "application/json" },
        body: data
      });
      const result = await response.json().catch(() => null);
      const errors = Array.isArray(result?.errors) ? result.errors : [];
      if (!response.ok || !result || result.ok === false || result.error || errors.length) {
        if (response.status === 429) throw new Error("The entry form is busy. Please wait a few minutes before trying again.");
        throw new Error("We couldn't confirm your entry. Your receipt is safely uploaded; please try submitting again.");
      }

      form.hidden = true;
      thanks.hidden = false;
      thanks.querySelector("h2").focus();
    } catch (error) {
      status.classList.add("error");
      status.textContent = error instanceof TypeError
        ? "We couldn't reach the entry service. Check your connection and try again."
        : error.message;
    } finally {
      button.disabled = false;
    }
  });
})();
