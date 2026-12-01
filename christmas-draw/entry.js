(() => {
  const form = document.getElementById("draw-form");
  const methods = document.getElementById("proof-methods");
  const linkChoice = form.querySelector('input[value="link"]');
  const fileField = document.getElementById("file-field");
  const linkField = document.getElementById("link-field");
  const fileInput = document.getElementById("draw-file");
  const linkInput = document.getElementById("draw-link");
  const button = form.querySelector('button[type="submit"]');
  const status = document.getElementById("draw-status");
  const thanks = document.getElementById("draw-thanks");

  function updateProofMethod() {
    const useLink = linkChoice.checked;
    fileField.hidden = useLink;
    fileInput.disabled = useLink;
    fileInput.required = !useLink;
    linkField.hidden = !useLink;
    linkInput.disabled = !useLink;
    linkInput.required = useLink;
  }

  function validateFile() {
    const file = fileInput.files[0];
    let message = "";
    if (file && file.size === 0) {
      message = "That file is empty. Please choose your receipt again.";
    } else if (file && file.size > 25_000_000) {
      message = "Choose a file of 25 MB or less, or use a receipt link.";
    } else if (file) {
      const types = fileInput.accept.split(",");
      const name = file.name.toLowerCase();
      const recognised = types.includes(file.type) || types.some(type => type.startsWith(".") && name.endsWith(type));
      if (!recognised) message = "Choose a JPG, PNG, WebP, HEIC, HEIF or PDF file.";
    }
    fileInput.setCustomValidity(message);
  }

  if (form.dataset.fileUploads === "enabled") {
    methods.hidden = false;
    form.querySelector('input[value="upload"]').checked = true;
  }
  updateProofMethod();
  methods.addEventListener("change", updateProofMethod);
  fileInput.addEventListener("change", validateFile);

  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (button.disabled) return;
    validateFile();
    if (!form.reportValidity()) return;

    const data = new FormData(form);
    button.disabled = true;
    status.classList.remove("error");
    status.textContent = "Sending your entry…";

    try {
      const response = await fetch(form.action, {
        method: "POST",
        headers: { Accept: "application/json" },
        body: data
      });
      const result = await response.json().catch(() => null);
      const errors = Array.isArray(result?.errors) ? result.errors : [];
      if (!response.ok || !result || result.ok === false || result.error || errors.length) {
        const uploadsUnavailable = result?.error === "File Uploads Not Permitted" ||
          errors.some(error => error.code === "NO_FILE_UPLOADS" || error.message === "File Uploads Not Permitted");
        if (uploadsUnavailable) {
          linkChoice.checked = true;
          updateProofMethod();
          methods.hidden = true;
          linkInput.focus();
          throw new Error("File uploads are unavailable. Paste a view-only receipt link above, then send your entry again.");
        }
        if (response.status === 413 || errors.some(error => error.code === "FILES_TOO_BIG")) {
          throw new Error("The file was too large to send. Choose a smaller file or use a receipt link.");
        }
        if (response.status === 429) {
          throw new Error("The form is busy. Please wait a few minutes before trying again.");
        }
        throw new Error(data.has("attachment")
          ? "We couldn’t confirm your entry. Try again, or choose ‘Use a receipt link’ to send your proof another way."
          : "We couldn’t confirm your entry. Please try again in a moment.");
      }
      form.reset();
      form.hidden = true;
      thanks.hidden = false;
      thanks.querySelector("h2").focus();
    } catch (error) {
      status.classList.add("error");
      status.textContent = error instanceof TypeError
        ? "We couldn’t reach the entry form. Check your connection and try again."
        : error.message;
    } finally {
      button.disabled = false;
    }
  });
})();
