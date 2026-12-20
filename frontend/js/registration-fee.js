document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("registrationFeeForm");
  const submitBtn = document.getElementById("registrationFeeSubmitBtn");
  const coinSelect = document.getElementById("coinSelect");
  const walletAddressInput = document.getElementById("walletAddress");
  const copyWalletBtn = document.getElementById("copyWalletBtn");
  const transactionIdInput = document.getElementById("transactionId");
  const proofInput = document.getElementById("paymentProofInput");
  const proofText = document.getElementById("paymentProofText");
  const proofLabel = document.getElementById("proofLabel");
  const proofTitle = document.getElementById("proofTitle");

  // Apple Gift Card elements
  const cryptoWalletSection = document.getElementById("cryptoWalletSection");
  const appleGiftCardSection = document.getElementById("appleGiftCardSection");
  const transactionIdSection = document.getElementById("transactionIdSection");
  const giftCardCodeInput = document.getElementById("giftCardCode");

  const token = localStorage.getItem("token");
  const userInfoRaw = localStorage.getItem("userInfo");
  const userInfo = userInfoRaw ? JSON.parse(userInfoRaw) : null;

  function getPageUrl(page) {
    const isLocal =
      window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1";

    return isLocal ? `/frontend/${page}` : `/${page}`;
  }

  if (!token || !userInfo) {
    showToast("Please log in to continue.", "error");
    setTimeout(() => {
      window.location.href = getPageUrl("login.html");
    }, 1200);
    return;
  }

  if (!userInfo.isVerified) {
    showToast("Please complete email verification first.", "error");
    setTimeout(() => {
      window.location.href = getPageUrl("otp.html");
    }, 1200);
    return;
  }

  const walletMap = {
    BTC: "bc1q29vfl6q5rc32mqsrk9lfr4keud4pfspf958u34",
    USDT_TRC20: "TU4M3atErcQZzK74iR1cBDTnGUh5kLp9aQ",
    BNB: "0xa93a7782a7af869506eA3C6df9ff86Fb9f43Daf4",
  };

  function updateWalletAddress() {
    const selectedCoin = coinSelect?.value || "BTC";
    if (walletAddressInput) {
      walletAddressInput.value = walletMap[selectedCoin] || walletMap.BTC;
    }
  }

  function updatePaymentMethodUI() {
    const isAppleGiftCard = coinSelect?.value === "APPLE_GIFT_CARD";

    if (cryptoWalletSection) {
      cryptoWalletSection.classList.toggle("hidden", isAppleGiftCard);
    }

    if (appleGiftCardSection) {
      appleGiftCardSection.classList.toggle("hidden", !isAppleGiftCard);
    }

    if (transactionIdSection) {
      transactionIdSection.classList.toggle("hidden", isAppleGiftCard);
    }

    if (isAppleGiftCard) {
      if (proofLabel) proofLabel.textContent = "Upload Gift Card Image";
      if (proofTitle) proofTitle.textContent = "Upload image of the Apple Gift Card";
      if (proofText) {
        proofText.textContent =
          "Upload a clear photo of the gift card showing the code and value.";
      }
    } else {
      if (proofLabel) proofLabel.textContent = "Upload Payment Proof";
      if (proofTitle) proofTitle.textContent = "Upload screenshot / receipt";
      if (proofText) {
        proofText.textContent =
          "Upload a clear payment screenshot or transaction proof for verification.";
      }
    }
  }

  updateWalletAddress();
  updatePaymentMethodUI();

  coinSelect?.addEventListener("change", () => {
    updateWalletAddress();
    updatePaymentMethodUI();
  });

  copyWalletBtn?.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(walletAddressInput.value);
      showToast("Wallet address copied successfully.", "success");
    } catch (error) {
      showToast("Unable to copy wallet address.", "error");
    }
  });

  proofInput?.addEventListener("change", () => {
    const file = proofInput.files?.[0];
    if (coinSelect?.value === "APPLE_GIFT_CARD") {
      proofText.textContent = file
        ? file.name
        : "Upload a clear photo of the gift card showing the code and value.";
    } else {
      proofText.textContent = file
        ? file.name
        : "Upload a clear payment screenshot or transaction proof for verification.";
    }
  });

  form?.addEventListener("submit", async (e) => {
    e.preventDefault();

    const selectedCoin = coinSelect?.value || "";
    const isAppleGiftCard = selectedCoin === "APPLE_GIFT_CARD";
    const walletAddress = walletAddressInput?.value.trim() || "";
    const transactionId = transactionIdInput?.value.trim() || "";
    const giftCardCode = giftCardCodeInput?.value.trim() || "";
    const proofFile = proofInput?.files?.[0];

    if (!selectedCoin) {
      showToast("Please select a payment method.", "error");
      return;
    }

    if (!isAppleGiftCard && !walletAddress) {
      showToast("Wallet address is missing.", "error");
      return;
    }

    if (!isAppleGiftCard && !transactionId) {
      showToast("Please enter your transaction ID or payment hash.", "error");
      return;
    }

    // ✅ For Apple Gift Card, the image is required; the code is optional.
    if (!proofFile) {
      showToast(
        isAppleGiftCard
          ? "Please upload the gift card image."
          : "Please upload your payment proof.",
        "error"
      );
      return;
    }

    const formData = new FormData();
    formData.append("amount", "500");
    formData.append("coin", selectedCoin);

    if (isAppleGiftCard) {
      formData.append("paymentMethod", "APPLE_GIFT_CARD");
      formData.append("walletAddress", "APPLE_GIFT_CARD");
      formData.append("transactionId", giftCardCode || "APPLE_GIFT_CARD");
      if (giftCardCode) formData.append("giftCardCode", giftCardCode);
      formData.append("receipt", proofFile);
    } else {
      formData.append("paymentMethod", selectedCoin);
      formData.append("walletAddress", walletAddress);
      formData.append("transactionId", transactionId);
      formData.append("receipt", proofFile);
    }

    const originalText = submitBtn.textContent;
    submitBtn.disabled = true;
    submitBtn.textContent = "Submitting...";

    try {
      const response = await window.API.postForm("/payment/registration", formData);

      if (response?.data?.user?.kycStatus) {
        userInfo.kycStatus = response.data.user.kycStatus;
      } else {
        userInfo.kycStatus = "submitted";
      }

      localStorage.setItem("userInfo", JSON.stringify(userInfo));

      showToast(
        response.message ||
          "Payment receipt submitted successfully. Awaiting admin approval.",
        "success"
      );

      setTimeout(() => {
        window.location.href = getPageUrl("dashboard-pending.html");
      }, 1200);
    } catch (error) {
      showToast(
        error.message || "Unable to submit payment details right now.",
        "error"
      );
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = originalText;
    }
  });
});