export const businessTypes = ["buyer", "supplier", "manufacturer", "farmer_fpo", "service_provider"] as const;

export const businessCopy = {
  en: {
    account: "Back to account", profile: "Business workspace", roster: "Team members", review: "Platform review queue",
    reviewStatus: "Review status", legalName: "Legal business name", type: "Business type", city: "City", region: "State or region",
    save: "Save profile", submit: "Submit for review", update: "Update role", role: "Role", note: "Decision note",
    decide: "Record decision", outcome: "Decision", waiting: "Please wait…", empty: "No pending reviews.",
    pendingEdit: "The profile is locked while a review is in progress.",
    internal: "This approval is internal. It does not certify licences, products or regulatory compliance.",
    reviewError: "Reviews could not be loaded. Refresh to try again.",
    profileError: "The profile or its review status could not be loaded. Refresh to try again.",
    rosterError: "Team members could not be loaded. Refresh to try again.",
    states: { draft: "Draft", pending: "Pending review", approved: "Approved internally", changes_requested: "Changes requested" },
    roles: { owner: "Owner", manager: "Profile manager", member: "Member" },
    types: { buyer: "Buyer", supplier: "Supplier", manufacturer: "Manufacturer", farmer_fpo: "Farmer or FPO", service_provider: "Service provider" },
    notices: { saved: "Update recorded.", refresh: "The profile or review changed. Check the latest version.", failed: "The update could not be completed. Check your details and permissions.", invalid: "Check the submitted details." },
  },
  hi: {
    account: "खाते पर वापस जाएँ", profile: "व्यवसाय कार्यक्षेत्र", roster: "टीम के सदस्य", review: "प्लेटफ़ॉर्म समीक्षा कतार",
    reviewStatus: "समीक्षा स्थिति", legalName: "व्यवसाय का कानूनी नाम", type: "व्यवसाय प्रकार", city: "शहर", region: "राज्य या क्षेत्र",
    save: "प्रोफ़ाइल सहेजें", submit: "समीक्षा के लिए भेजें", update: "भूमिका बदलें", role: "भूमिका", note: "निर्णय का कारण",
    decide: "निर्णय दर्ज करें", outcome: "निर्णय", waiting: "कृपया प्रतीक्षा करें…", empty: "कोई लंबित समीक्षा नहीं है।",
    pendingEdit: "समीक्षा के दौरान प्रोफ़ाइल में बदलाव नहीं हो सकते।",
    internal: "यह आंतरिक मंज़ूरी है। यह लाइसेंस, उत्पाद या कानूनी अनुपालन का प्रमाण नहीं है।",
    reviewError: "समीक्षाएँ लोड नहीं हुईं। फिर प्रयास करें।",
    profileError: "प्रोफ़ाइल या समीक्षा स्थिति लोड नहीं हुई। फिर प्रयास करें।",
    rosterError: "टीम के सदस्य लोड नहीं हुए। फिर प्रयास करें।",
    states: { draft: "मसौदा", pending: "समीक्षा लंबित", approved: "आंतरिक मंज़ूरी", changes_requested: "बदलाव आवश्यक" },
    roles: { owner: "मालिक", manager: "प्रोफ़ाइल प्रबंधक", member: "सदस्य" },
    types: { buyer: "खरीदार", supplier: "आपूर्तिकर्ता", manufacturer: "निर्माता", farmer_fpo: "किसान या एफपीओ", service_provider: "सेवा प्रदाता" },
    notices: { saved: "बदलाव दर्ज हो गया।", refresh: "प्रोफ़ाइल या समीक्षा बदल गई है। नवीनतम जानकारी देखें।", failed: "बदलाव दर्ज नहीं हुआ। जानकारी और अनुमति जाँचें।", invalid: "दी गई जानकारी जाँचें।" },
  },
};
