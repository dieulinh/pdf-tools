const fileInput = document.getElementById("fileInput");
const pdfFrame = document.getElementById("pdfFrame");
const viewer = document.getElementById("viewer");
const fileNameEl = document.getElementById("fileName");
const clearBtn = document.getElementById("clearBtn");
const deleteInput = document.getElementById("deleteInput");
const deleteBtn = document.getElementById("deleteBtn");
const pageCountEl = document.getElementById("pageCount");

let currentUrl;
let currentBytes;
let currentName = "";
let pageCount = 0;

const resetViewer = () => {
  if (currentUrl) {
    URL.revokeObjectURL(currentUrl);
    currentUrl = undefined;
  }
  pdfFrame.removeAttribute("src");
  viewer.classList.add("hidden");
  fileNameEl.textContent = "";
  deleteBtn.disabled = true;
  deleteInput.value = "";
  deleteInput.removeAttribute("max");
  pageCountEl.textContent = "";
  fileInput.value = "";
  currentBytes = undefined;
  currentName = "";
  pageCount = 0;
};

const updateBlobPreview = (bytes) => {
  if (currentUrl) {
    URL.revokeObjectURL(currentUrl);
  }
  const blob = new Blob([bytes], { type: "application/pdf" });
  currentUrl = URL.createObjectURL(blob);
  pdfFrame.src = currentUrl;
};

const refreshPageInfo = async (bytes) => {
  try {
    const pdfDoc = await PDFLib.PDFDocument.load(bytes);
    pageCount = pdfDoc.getPageCount();
    deleteInput.setAttribute("max", pageCount.toString());
    deleteInput.value = Math.min(Number(deleteInput.value) || 1, pageCount);
    pageCountEl.textContent = `Page count: ${pageCount}`;
    deleteBtn.disabled = pageCount < 2;
    return pdfDoc;
  } catch (error) {
    console.error("Failed to read PDF metadata", error);
    pageCountEl.textContent = "Unable to read page data.";
    deleteBtn.disabled = true;
    throw error;
  }
};

fileInput.addEventListener("change", (event) => {
  const [file] = event.target.files || [];
  if (!file) {
    return;
  }

  if (file.type !== "application/pdf") {
    alert("Please choose a PDF file.");
    event.target.value = "";
    return;
  }

  const reader = new FileReader();
  reader.onload = async () => {
    try {
      currentBytes = new Uint8Array(reader.result);
      currentName = file.name;
      updateBlobPreview(currentBytes);
      await refreshPageInfo(currentBytes);
      fileNameEl.textContent = currentName;
      viewer.classList.remove("hidden");
    } catch (error) {
      alert("Unable to render this PDF.");
      resetViewer();
    }
  };

  reader.onerror = () => {
    alert("Unable to read the file. Please try again.");
    event.target.value = "";
  };

  reader.readAsArrayBuffer(file);
});

clearBtn.addEventListener("click", () => {
  resetViewer();
});

deleteBtn.addEventListener("click", async () => {
  if (!currentBytes) {
    return;
  }

  if (pageCount < 2) {
    alert("A PDF must contain at least one page.");
    return;
  }

  const requestedPage = Number(deleteInput.value);
  if (!Number.isInteger(requestedPage) || requestedPage < 1 || requestedPage > pageCount) {
    alert(`Enter a page number between 1 and ${pageCount}.`);
    return;
  }

  deleteBtn.disabled = true;
  deleteBtn.textContent = "Deleting...";

  try {
    const pdfDoc = await PDFLib.PDFDocument.load(currentBytes);
    pdfDoc.removePage(requestedPage - 1);
    const updatedBytes = await pdfDoc.save();
    currentBytes = updatedBytes;
    updateBlobPreview(currentBytes);
    await refreshPageInfo(currentBytes);
    fileNameEl.textContent = `${currentName} (edited)`;
  } catch (error) {
    console.error("Failed to delete page", error);
    alert("Unable to delete that page. Please try again.");
    try {
      await refreshPageInfo(currentBytes);
    } catch (refreshError) {
      console.error("Unable to refresh PDF metadata", refreshError);
    }
  } finally {
    deleteBtn.textContent = "Delete";
    deleteBtn.disabled = pageCount < 2;
  }
});
