export const orderCaseKinds = ["delay", "damage", "short_delivery", "recall", "other"] as const;

export const orderCaseCopy = {
  en: {
    title: "Order issues and refunds", category: "Issue type", details: "Describe the issue", open: "Open issue",
    decision: "Decision", note: "Decision or receipt note", amount: "Refund amount (INR)", reference: "Outgoing bank reference",
    decide: "Record decision", sent: "Record refund sent", receipt: "Record refund receipt", credit: "Amount credited (INR)",
    confirmHelp: "Check your bank ledger before confirming. Report a mismatch if the credit is missing or different.",
    refundHelp: "Send the approved amount directly outside this platform. Record the transfer only after sending it.",
    empty: "No open or previous cases.", saved: "Order case updated.", error: "Update failed. Check the case state, the amount and your permissions.",
    waiting: "Please wait…",
    kinds: { delay: "Delivery delay", damage: "Damaged goods", short_delivery: "Short delivery", recall: "Batch recall", other: "Other order issue" },
    states: {
      open: "Open", resolved: "Resolved without refund", declined: "Declined", refund_approved: "Refund approved",
      refund_sent: "Refund sent, awaiting receipt", refund_confirmed: "Refund receipt confirmed", refund_disputed: "Refund receipt disputed",
    },
  },
  hi: {
    title: "ऑर्डर समस्याएँ और धनवापसी", category: "समस्या का प्रकार", details: "समस्या का विवरण", open: "समस्या दर्ज करें",
    decision: "निर्णय", note: "निर्णय या प्राप्ति का विवरण", amount: "धनवापसी राशि (रुपये)", reference: "भेजी गई राशि का बैंक संदर्भ",
    decide: "निर्णय दर्ज करें", sent: "धनवापसी भेजने का विवरण", receipt: "धनवापसी प्राप्ति दर्ज करें", credit: "प्राप्त राशि (रुपये)",
    confirmHelp: "पुष्टि से पहले बैंक रिकॉर्ड देखें। राशि नहीं मिली या अलग है तो विवाद दर्ज करें।",
    refundHelp: "स्वीकृत राशि सीधे बैंक से भेजें। भेजने के बाद ही ट्रांसफ़र दर्ज करें।",
    empty: "कोई समस्या दर्ज नहीं है।", saved: "ऑर्डर का रिकॉर्ड अपडेट हुआ।", error: "बदलाव दर्ज नहीं हुआ। स्थिति, राशि और अनुमति जाँचें।",
    waiting: "कृपया प्रतीक्षा करें…",
    kinds: { delay: "डिलीवरी में देरी", damage: "क्षतिग्रस्त सामान", short_delivery: "कम सामान मिला", recall: "बैच वापस मँगाया गया", other: "अन्य समस्या" },
    states: {
      open: "खुला", resolved: "बिना धनवापसी समाधान", declined: "अस्वीकृत", refund_approved: "धनवापसी मंज़ूर",
      refund_sent: "धनवापसी भेजी गई, पुष्टि बाकी", refund_confirmed: "धनवापसी प्राप्ति की पुष्टि", refund_disputed: "धनवापसी प्राप्ति पर विवाद",
    },
  },
};
