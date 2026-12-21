import type {DiscoverySector,LocalizedText} from "./discovery-types";
export type Guide = {
  id:string;
  title:LocalizedText;
  summary:LocalizedText;
  path:string;
  sector:DiscoverySector|null;
  steps:readonly {title:LocalizedText;body:LocalizedText}[];
  checklist:readonly LocalizedText[];
};

export const guides: readonly Guide[] = [
  {
    "id": "ingredients",
    "title": {
      "en": "Buy ingredients with confidence",
      "hi": "सही खाद्य सामग्री खरीदें"
    },
    "summary": {
      "en": "Define the required ingredient before negotiating the price. Compare usable quality and delivered cost, not just price per kilogram.",
      "hi": "मूल्य तय करने से पहले सामग्री की आवश्यकता स्पष्ट करें। केवल प्रति किलो मूल्य नहीं, गुणवत्ता और डिलीवरी सहित लागत तुलना करें।"
    },
    "path": "/ingredients",
    "sector": "ingredients",
    "steps": [
      {
        "title": {
          "en": "Define the grade",
          "hi": "ग्रेड तय करें"
        },
        "body": {
          "en": "Write the food application, variety, particle size, moisture, composition and relevant allergen requirements. Ask the supplier to confirm which properties are guaranteed and which are typical.",
          "hi": "खाद्य उपयोग, किस्म, कण आकार, नमी, संरचना और एलर्जी आवश्यकताएँ लिखें। सप्लायर से गारंटी वाले गुण और सामान्य गुण अलग पूछें।"
        }
      },
      {
        "title": {
          "en": "Compare equivalent offers",
          "hi": "समान ऑफर तुलना करें"
        },
        "body": {
          "en": "Use the same weight, packaging and grade for each offer. Record freight, tax, minimum quantity and payment terms separately so a low advertised price does not hide a higher delivered cost.",
          "hi": "हर ऑफर में समान वजन, पैक और ग्रेड रखें। भाड़ा, कर, न्यूनतम मात्रा और भुगतान शर्तें अलग दर्ज करें।"
        }
      },
      {
        "title": {
          "en": "Request a representative sample",
          "hi": "प्रतिनिधि नमूना माँगें"
        },
        "body": {
          "en": "Ask whether the sample comes from a commercial production lot and whether that lot can be reserved. Check a suitable certificate of analysis and test the sample in your actual recipe.",
          "hi": "पूछें कि नमूना व्यावसायिक बैच से है और वह बैच आरक्षित हो सकता है या नहीं। उपयुक्त विश्लेषण प्रमाण और रेसिपी में परीक्षण करें।"
        }
      },
      {
        "title": {
          "en": "Plan receiving and storage",
          "hi": "प्राप्ति और भंडारण की योजना"
        },
        "body": {
          "en": "Confirm transport conditions, shelf-life remaining on delivery, packaging integrity and traceable lot numbers. Agree who bears the cost if a delivery fails the agreed specification.",
          "hi": "परिवहन, डिलीवरी पर बची शेल्फ लाइफ, पैक की स्थिति और बैच नंबर जाँचें। विनिर्देश विफल होने पर खर्च कौन उठाएगा तय करें।"
        }
      },
      {
        "title": {
          "en": "Approve the written terms",
          "hi": "लिखित शर्तें स्वीकार करें"
        },
        "body": {
          "en": "Record the specification version, delivery date, landed price, acceptance criteria and replacement terms before releasing funds. Keep the written quote and receiving records together.",
          "hi": "भुगतान से पहले विनिर्देश संस्करण, तिथि, कुल मूल्य, स्वीकृति और बदलने की शर्तें दर्ज करें। लिखित मूल्य प्रस्ताव और प्राप्ति रिकॉर्ड साथ रखें।"
        }
      }
    ],
    "checklist": [
      {
        "en": "Confirm grade and application",
        "hi": "ग्रेड और उपयोग जाँचें"
      },
      {
        "en": "Record delivered cost and MOQ",
        "hi": "कुल लागत और न्यूनतम मात्रा दर्ज करें"
      },
      {
        "en": "Approve a sample and lot evidence",
        "hi": "नमूना और बैच प्रमाण स्वीकार करें"
      },
      {
        "en": "Agree rejection and replacement terms",
        "hi": "अस्वीकृति और बदलने की शर्तें तय करें"
      }
    ]
  },
  {
    "id": "manufacturing",
    "title": {
      "en": "Choose a food manufacturer",
      "hi": "खाद्य निर्माता चुनें"
    },
    "summary": {
      "en": "Treat a manufacturing quotation as a product-specific technical and commercial agreement. Start with a pilot, not a large production order.",
      "hi": "निर्माण प्रस्ताव को उत्पाद-विशिष्ट तकनीकी और व्यावसायिक समझौता मानें। बड़े ऑर्डर से पहले पायलट बैच करें।"
    },
    "path": "/manufacturers",
    "sector": "manufacturing",
    "steps": [
      {
        "title": {
          "en": "Build a product brief",
          "hi": "उत्पाद विवरण बनाएँ"
        },
        "body": {
          "en": "Describe the target customer, product format, pack sizes, intended distribution channel, desired shelf life and target production quantity. Share confidential formulas only under appropriate protections.",
          "hi": "लक्षित ग्राहक, उत्पाद, पैक आकार, बिक्री चैनल, अपेक्षित शेल्फ लाइफ और उत्पादन मात्रा लिखें। गोपनीय रेसिपी उचित सुरक्षा में साझा करें।"
        }
      },
      {
        "title": {
          "en": "Check the actual production site",
          "hi": "वास्तविक उत्पादन स्थल जाँचें"
        },
        "body": {
          "en": "Ask the manufacturer which facility and production line will make your product, and whether it handles allergens or incompatible materials. Review evidence for that facility, not only a corporate brochure.",
          "hi": "निर्माता से वास्तविक सुविधा और उत्पादन लाइन पूछें तथा एलर्जी या असंगत सामग्री का प्रबंधन जाँचें। केवल कंपनी ब्रोशर नहीं, उसी सुविधा का प्रमाण देखें।"
        }
      },
      {
        "title": {
          "en": "Agree pilot and acceptance",
          "hi": "पायलट और स्वीकृति तय करें"
        },
        "body": {
          "en": "Specify how samples will be evaluated, who pays for the pilot, what changes are allowed and how the agreed recipe and sensory standards will be recorded.",
          "hi": "नमूना मूल्यांकन, पायलट खर्च, अनुमत बदलाव और स्वीकृत रेसिपी व स्वाद मानक दर्ज करने की प्रक्रिया तय करें।"
        }
      },
      {
        "title": {
          "en": "Separate production costs",
          "hi": "निर्माण लागत अलग करें"
        },
        "body": {
          "en": "Ask for setup, raw material, conversion, packaging, testing, storage, freight and tax costs separately. Clarify yield assumptions, scrap ownership and what is included in the minimum run.",
          "hi": "सेटअप, कच्चा माल, उत्पादन, पैकेजिंग, परीक्षण, भंडारण, भाड़ा और कर अलग पूछें। उपज, स्क्रैप और न्यूनतम बैच की शर्तें स्पष्ट करें।"
        }
      },
      {
        "title": {
          "en": "Plan production handover",
          "hi": "उत्पादन हस्तांतरण की योजना"
        },
        "body": {
          "en": "Agree milestone approvals, batch records, release testing, delivery and handling of deviations. Confirm ownership of recipes, artwork and unused stock before signing.",
          "hi": "माइलस्टोन स्वीकृति, बैच रिकॉर्ड, रिलीज परीक्षण, डिलीवरी और बदलाव प्रबंधन तय करें। रेसिपी, आर्टवर्क और बचा स्टॉक किसका है जाँचें।"
        }
      }
    ],
    "checklist": [
      {
        "en": "Identify actual plant and line",
        "hi": "वास्तविक प्लांट और लाइन पहचानें"
      },
      {
        "en": "Agree pilot specification",
        "hi": "पायलट विनिर्देश तय करें"
      },
      {
        "en": "Compare setup and conversion costs",
        "hi": "सेटअप और उत्पादन खर्च तुलना करें"
      },
      {
        "en": "Confirm traceability and release terms",
        "hi": "ट्रेसबिलिटी और रिलीज शर्तें जाँचें"
      }
    ]
  },
  {
    "id": "private-label",
    "title": {
      "en": "Launch a product under your own brand",
      "hi": "अपने ब्रांड से उत्पाद लॉन्च करें"
    },
    "summary": {
      "en": "A label preview is not a production approval. Decide which parts of the recipe, packaging and brand you own before committing to a manufacturer.",
      "hi": "लेबल प्रीव्यू उत्पादन स्वीकृति नहीं है। निर्माता से समझौते से पहले रेसिपी, पैक और ब्रांड अधिकार तय करें।"
    },
    "path": "/label-studio",
    "sector": "private-label",
    "steps": [
      {
        "title": {
          "en": "Choose the brand model",
          "hi": "ब्रांड मॉडल चुनें"
        },
        "body": {
          "en": "Compare using the manufacturer's existing formulation with commissioning a custom formulation. Ask about exclusivity, ownership, permitted territories and the right to move to another producer.",
          "hi": "निर्माता की मौजूदा रेसिपी और कस्टम रेसिपी की तुलना करें। विशेष अधिकार, स्वामित्व, क्षेत्र और निर्माता बदलने के अधिकार पूछें।"
        }
      },
      {
        "title": {
          "en": "Validate buyer demand",
          "hi": "खरीदार माँग जाँचें"
        },
        "body": {
          "en": "Speak with intended retailers or consumers and test a small range of pack sizes. Build a price waterfall including manufacturing, packaging, channel deductions, delivery and returns.",
          "hi": "लक्षित विक्रेता या ग्राहकों से बात करें और छोटे पैक विकल्प जाँचें। निर्माण, पैकेजिंग, चैनल कटौती, डिलीवरी और वापसी सहित मूल्य योजना बनाएँ।"
        }
      },
      {
        "title": {
          "en": "Prepare the artwork brief",
          "hi": "आर्टवर्क विवरण तैयार करें"
        },
        "body": {
          "en": "Specify brand name, product identity, pack dimensions, variant, net quantity and design direction. Reserve space for all applicable mandatory declarations and seek product-specific label review.",
          "hi": "ब्रांड, उत्पाद पहचान, पैक आकार, प्रकार, शुद्ध मात्रा और डिजाइन तय करें। लागू अनिवार्य घोषणाओं के लिए जगह रखें और उत्पाद-विशिष्ट समीक्षा कराएँ।"
        }
      },
      {
        "title": {
          "en": "Review printed samples",
          "hi": "प्रिंट नमूने जाँचें"
        },
        "body": {
          "en": "Compare artwork with the actual printed proof, readability, seal placement and coding area. Test the finished pack with the intended product before authorizing a large print run.",
          "hi": "वास्तविक प्रिंट प्रूफ, पठनीयता, सील और कोडिंग जगह जाँचें। बड़े प्रिंट से पहले उत्पाद के साथ तैयार पैक परीक्षण करें।"
        }
      },
      {
        "title": {
          "en": "Control first commercial batch",
          "hi": "पहला व्यावसायिक बैच नियंत्रित करें"
        },
        "body": {
          "en": "Approve only after written recipe, pack specification, relevant tests and commercial terms are agreed. Retain artwork revision, batch code, invoice and customer feedback for subsequent changes.",
          "hi": "रेसिपी, पैक विनिर्देश, परीक्षण और शर्तें लिखित रूप में तय होने पर स्वीकृति दें। आगे बदलाव के लिए आर्टवर्क संस्करण, बैच कोड, बिल और प्रतिक्रिया रखें।"
        }
      }
    ],
    "checklist": [
      {
        "en": "Confirm recipe and brand ownership",
        "hi": "रेसिपी और ब्रांड स्वामित्व जाँचें"
      },
      {
        "en": "Approve packaging proof",
        "hi": "पैकेजिंग प्रूफ स्वीकार करें"
      },
      {
        "en": "Review label with qualified specialist",
        "hi": "योग्य विशेषज्ञ से लेबल जाँचें"
      },
      {
        "en": "Confirm commercial batch terms",
        "hi": "व्यावसायिक बैच शर्तें तय करें"
      }
    ]
  },
  {
    "id": "packaging",
    "title": {
      "en": "Select the right food packaging",
      "hi": "सही खाद्य पैकेजिंग चुनें"
    },
    "summary": {
      "en": "Packaging must protect the intended food throughout transport, storage and use. Choose material by function before choosing appearance.",
      "hi": "पैकेजिंग को परिवहन, भंडारण और उपयोग में खाद्य उत्पाद सुरक्षित रखना चाहिए। रूप से पहले कार्यक्षमता के आधार पर सामग्री चुनें।"
    },
    "path": "/services?kind=packaging",
    "sector": "packaging",
    "steps": [
      {
        "title": {
          "en": "Describe the food and process",
          "hi": "खाद्य और प्रक्रिया का विवरण"
        },
        "body": {
          "en": "Tell the provider whether the food is dry, oily, acidic, frozen or hot-filled and whether it needs light, oxygen or moisture protection. Include filling and sealing conditions.",
          "hi": "प्रदाता को सूखा, तैलीय, अम्लीय, फ्रोजन या गरम भरा खाद्य तथा प्रकाश, ऑक्सीजन और नमी सुरक्षा आवश्यकता बताएँ। भरने और सील की स्थिति दें।"
        }
      },
      {
        "title": {
          "en": "Compare complete pack structures",
          "hi": "पूरी पैक संरचना तुलना करें"
        },
        "body": {
          "en": "Ask for material layers, thickness, barrier properties, dimensions and compatibility with the filling line. Confirm food-contact suitability for the specific use rather than a generic material claim.",
          "hi": "सामग्री परत, मोटाई, बैरियर गुण, आकार और फिलिंग लाइन अनुकूलता पूछें। सामान्य दावे के बजाय विशिष्ट उपयोग के लिए खाद्य संपर्क उपयुक्तता जाँचें।"
        }
      },
      {
        "title": {
          "en": "Calculate packaging cost per unit",
          "hi": "प्रति इकाई पैक लागत निकालें"
        },
        "body": {
          "en": "Compare material, print tooling, minimum print run, freight and rejected packs. Record whether price is per piece, roll or kilogram and normalize each quote to usable finished packs.",
          "hi": "सामग्री, प्रिंट टूलिंग, न्यूनतम प्रिंट, भाड़ा और खराब पैक तुलना करें। प्रति पीस, रोल या किलो मूल्य को उपयोगी तैयार पैक में बदलें।"
        }
      },
      {
        "title": {
          "en": "Trial on your filling line",
          "hi": "फिलिंग लाइन पर परीक्षण"
        },
        "body": {
          "en": "Use trial packs to inspect seals, leakage, deformation, print rub and performance during handling. Test with actual product and intended conditions; a sample alone cannot establish shelf life.",
          "hi": "ट्रायल पैक में सील, रिसाव, विकृति, प्रिंट और हैंडलिंग प्रदर्शन जाँचें। वास्तविक उत्पाद और स्थितियों में परीक्षण करें; केवल नमूने से शेल्फ लाइफ तय नहीं होती।"
        }
      },
      {
        "title": {
          "en": "Agree specifications and delivery",
          "hi": "विनिर्देश और डिलीवरी तय करें"
        },
        "body": {
          "en": "Approve artwork, dimensional tolerances, batch identification and receiving checks. Confirm storage requirements, lead time, reprint policy and what happens to unused printed stock.",
          "hi": "आर्टवर्क, आकार सहनशीलता, बैच पहचान और प्राप्ति जाँच स्वीकार करें। भंडारण, समय, रीप्रिंट और बचे प्रिंटेड स्टॉक की शर्तें तय करें।"
        }
      }
    ],
    "checklist": [
      {
        "en": "Confirm material for intended food use",
        "hi": "उपयोग हेतु सामग्री की पुष्टि करें"
      },
      {
        "en": "Compare usable pack cost",
        "hi": "उपयोगी पैक लागत तुलना करें"
      },
      {
        "en": "Trial seal and print quality",
        "hi": "सील और प्रिंट गुणवत्ता जाँचें"
      },
      {
        "en": "Approve artwork and rejection terms",
        "hi": "आर्टवर्क और अस्वीकृति शर्तें स्वीकार करें"
      }
    ]
  },
  {
    "id": "laboratory",
    "title": {
      "en": "Plan food testing and quality checks",
      "hi": "खाद्य परीक्षण और गुणवत्ता जाँच की योजना"
    },
    "summary": {
      "en": "Testing requirements depend on food type, purpose, target market and intended claims. Choose a laboratory with a suitable current scope.",
      "hi": "परीक्षण आवश्यकता खाद्य प्रकार, उद्देश्य, लक्षित बाजार और दावे पर निर्भर है। उपयुक्त वर्तमान दायरे वाली प्रयोगशाला चुनें।"
    },
    "path": "/services?kind=laboratory",
    "sector": "laboratory",
    "steps": [
      {
        "title": {
          "en": "Define the test purpose",
          "hi": "परीक्षण उद्देश्य तय करें"
        },
        "body": {
          "en": "Explain whether the work is for product development, incoming inspection, label review, complaint investigation, shelf-life study or a particular regulatory requirement. Ask a qualified professional to identify the needed tests.",
          "hi": "उत्पाद विकास, प्राप्ति जाँच, लेबल, शिकायत, शेल्फ लाइफ या नियामक आवश्यकता का उद्देश्य बताएँ। जरूरी परीक्षण योग्य विशेषज्ञ से तय कराएँ।"
        }
      },
      {
        "title": {
          "en": "Check method and scope",
          "hi": "विधि और दायरा जाँचें"
        },
        "body": {
          "en": "Confirm the exact laboratory location, current recognition or accreditation where required, and whether the food matrix and requested test method fall within its current scope.",
          "hi": "वास्तविक प्रयोगशाला, लागू वर्तमान मान्यता और खाद्य नमूना व परीक्षण विधि उसके दायरे में है या नहीं जाँचें।"
        }
      },
      {
        "title": {
          "en": "Prepare the sample properly",
          "hi": "नमूना सही तैयार करें"
        },
        "body": {
          "en": "Ask the lab for sample mass, container, temperature, handling instructions, identification and delivery window. Preserve chain-of-custody information where required.",
          "hi": "नमूना मात्रा, कंटेनर, तापमान, हैंडलिंग, पहचान और डिलीवरी समय पूछें। आवश्यकता पर चेन-ऑफ-कस्टडी जानकारी रखें।"
        }
      },
      {
        "title": {
          "en": "Review turnaround and quotation",
          "hi": "समय और मूल्य प्रस्ताव देखें"
        },
        "body": {
          "en": "Ask for itemized tests, reporting limits where relevant, sample collection fees, taxes and turnaround. Confirm whether repeat testing or subcontracting is included.",
          "hi": "परीक्षण सूची, आवश्यक रिपोर्टिंग सीमा, नमूना संग्रह शुल्क, कर और समय पूछें। दोबारा या बाहरी परीक्षण शामिल है या नहीं जाँचें।"
        }
      },
      {
        "title": {
          "en": "Interpret and act on results",
          "hi": "परिणाम समझें और कार्य करें"
        },
        "body": {
          "en": "Compare the report with the agreed product specification and applicable requirements using qualified advice. Do not infer whole-batch safety from an unrepresentative sample; document deviations and corrective action.",
          "hi": "योग्य सलाह से रिपोर्ट की स्वीकृत विनिर्देश और लागू आवश्यकताओं से तुलना करें। अप्रतिनिधि नमूने से पूरे बैच की सुरक्षा न मानें; बदलाव और सुधार दर्ज करें।"
        }
      }
    ],
    "checklist": [
      {
        "en": "Confirm test purpose and matrix",
        "hi": "परीक्षण उद्देश्य और नमूना तय करें"
      },
      {
        "en": "Verify current laboratory scope",
        "hi": "वर्तमान प्रयोगशाला दायरा जाँचें"
      },
      {
        "en": "Follow sample handling instructions",
        "hi": "नमूना निर्देश का पालन करें"
      },
      {
        "en": "Keep report and corrective actions",
        "hi": "रिपोर्ट और सुधार रिकॉर्ड रखें"
      }
    ]
  },
  {
    "id": "farm",
    "title": {
      "en": "Source farm produce reliably",
      "hi": "भरोसेमंद कृषि उपज खरीदें"
    },
    "summary": {
      "en": "Agricultural supply varies by harvest, grade and location. Match procurement timing with storage and processing capacity.",
      "hi": "कृषि आपूर्ति फसल, ग्रेड और स्थान पर बदलती है। खरीद समय को भंडारण और प्रसंस्करण क्षमता से मिलाएँ।"
    },
    "path": "/harvest",
    "sector": "farm",
    "steps": [
      {
        "title": {
          "en": "Identify grade and season",
          "hi": "ग्रेड और मौसम पहचानें"
        },
        "body": {
          "en": "Specify crop variety, maturity, acceptable defects, moisture where relevant, and planned collection date. Ask whether quantity is an estimate or already harvested and available.",
          "hi": "फसल किस्म, पकाव, अनुमत दोष, आवश्यक नमी और संग्रह तिथि तय करें। मात्रा अनुमानित है या तैयार उपज, पूछें।"
        }
      },
      {
        "title": {
          "en": "Plan collection and inspection",
          "hi": "संग्रह और निरीक्षण योजना"
        },
        "body": {
          "en": "Confirm collection point, packing method, weighing arrangements and grading checks. Agree how weights, rejects and quality differences are recorded on receipt.",
          "hi": "संग्रह स्थान, पैकिंग, वजन और ग्रेड जाँच तय करें। प्राप्ति पर वजन, अस्वीकृत मात्रा और गुणवत्ता अंतर रिकॉर्ड करने की प्रक्रिया तय करें।"
        }
      },
      {
        "title": {
          "en": "Allow for transit loss",
          "hi": "परिवहन नुकसान ध्यान में रखें"
        },
        "body": {
          "en": "Estimate sorting loss and usable yield from a representative batch. Compare the cost per usable kilogram after packing, loading, transport and spoilage.",
          "hi": "प्रतिनिधि बैच से छँटाई नुकसान और उपयोगी उपज का अनुमान लें। पैकिंग, लोडिंग, परिवहन और खराबी के बाद प्रति उपयोगी किलो लागत तुलना करें।"
        }
      },
      {
        "title": {
          "en": "Align with processing capacity",
          "hi": "प्रसंस्करण क्षमता से मिलाएँ"
        },
        "body": {
          "en": "Schedule deliveries to avoid receiving more perishable material than can be stored or processed safely. Confirm backup storage or alternative collection arrangements.",
          "hi": "सुरक्षित भंडारण या प्रसंस्करण क्षमता से अधिक जल्दी खराब होने वाली सामग्री न लें। वैकल्पिक भंडारण या संग्रह व्यवस्था तय करें।"
        }
      },
      {
        "title": {
          "en": "Confirm settlement terms",
          "hi": "भुगतान शर्तें पुष्टि करें"
        },
        "body": {
          "en": "Write down price basis, final weight, inspection criteria, transport responsibility, payment timing and any deductions. Verify the payee independently before settlement.",
          "hi": "मूल्य आधार, अंतिम वजन, निरीक्षण मानक, परिवहन जिम्मेदारी, भुगतान समय और कटौती लिखें। भुगतान से पहले प्राप्तकर्ता स्वतंत्र रूप से जाँचें।"
        }
      }
    ],
    "checklist": [
      {
        "en": "Confirm crop, grade and harvest window",
        "hi": "फसल, ग्रेड और कटाई समय तय करें"
      },
      {
        "en": "Agree weighing and collection",
        "hi": "वजन और संग्रह तय करें"
      },
      {
        "en": "Estimate usable yield and transit loss",
        "hi": "उपयोगी उपज और नुकसान अनुमानित करें"
      },
      {
        "en": "Record payment and deductions",
        "hi": "भुगतान और कटौती दर्ज करें"
      }
    ]
  },
  {
    "id": "retail",
    "title": {
      "en": "Buy food packs for your business",
      "hi": "व्यवसाय के लिए खाद्य पैक खरीदें"
    },
    "summary": {
      "en": "Compare a product's net quantity, landed cost, expiry and seller terms before ordering. Plan reorder quantities from actual sales.",
      "hi": "ऑर्डर से पहले शुद्ध मात्रा, कुल लागत, एक्सपायरी और विक्रेता शर्तें तुलना करें। वास्तविक बिक्री के आधार पर पुनः ऑर्डर तय करें।"
    },
    "path": "/shop",
    "sector": "retail",
    "steps": [
      {
        "title": {
          "en": "Compare equivalent pack sizes",
          "hi": "समान पैक आकार तुलना करें"
        },
        "body": {
          "en": "Use the net quantity and unit of sale to calculate price per kilogram or item. A larger pack is not always cheaper after shipping and taxes.",
          "hi": "शुद्ध मात्रा और बिक्री इकाई से प्रति किलो या पीस मूल्य निकालें। भाड़ा और कर के बाद बड़ा पैक हमेशा सस्ता नहीं होता।"
        }
      },
      {
        "title": {
          "en": "Check seller and availability",
          "hi": "विक्रेता और उपलब्धता जाँचें"
        },
        "body": {
          "en": "Confirm serviceable location, current stock, dispatch time and invoice details. A published offer is not a stock reservation until the order is confirmed.",
          "hi": "सेवा स्थान, वर्तमान स्टॉक, प्रेषण समय और बिल विवरण जाँचें। ऑर्डर पुष्टि तक प्रकाशित ऑफर स्टॉक आरक्षण नहीं है।"
        }
      },
      {
        "title": {
          "en": "Plan shelf life and storage",
          "hi": "शेल्फ लाइफ और भंडारण योजना"
        },
        "body": {
          "en": "Check remaining shelf life on delivery and the storage conditions of the food. Match the order size to realistic sales and use oldest suitable stock first.",
          "hi": "डिलीवरी पर बची शेल्फ लाइफ और भंडारण स्थिति जाँचें। ऑर्डर मात्रा वास्तविक बिक्री से मिलाएँ और पहले पुराना उपयुक्त स्टॉक उपयोग करें।"
        }
      },
      {
        "title": {
          "en": "Review full checkout cost",
          "hi": "चेकआउट की पूरी लागत देखें"
        },
        "body": {
          "en": "Check pack price, tax, delivery and any additional charges before confirming. Retain the order reference and follow the payment instructions associated with that order only.",
          "hi": "पुष्टि से पहले पैक मूल्य, कर, डिलीवरी और अतिरिक्त शुल्क देखें। ऑर्डर संदर्भ रखें और उसी ऑर्डर के भुगतान निर्देश का पालन करें।"
        }
      },
      {
        "title": {
          "en": "Inspect goods on delivery",
          "hi": "डिलीवरी पर माल जाँचें"
        },
        "body": {
          "en": "Count the packs, check seals, dates and batch details, and record damage promptly. Follow the seller's agreed return and complaint procedure.",
          "hi": "पैक गिनें, सील, तिथि और बैच जाँचें तथा नुकसान तुरंत दर्ज करें। विक्रेता की स्वीकृत वापसी और शिकायत प्रक्रिया अपनाएँ।"
        }
      }
    ],
    "checklist": [
      {
        "en": "Compare unit prices",
        "hi": "इकाई मूल्य तुलना करें"
      },
      {
        "en": "Check stock and delivery terms",
        "hi": "स्टॉक और डिलीवरी शर्तें जाँचें"
      },
      {
        "en": "Plan inventory by shelf life",
        "hi": "शेल्फ लाइफ से स्टॉक योजना बनाएँ"
      },
      {
        "en": "Inspect and retain invoice",
        "hi": "माल जाँचें और बिल रखें"
      }
    ]
  },
  {
    "id": "launch",
    "title": {
      "en": "Start a food processing business",
      "hi": "खाद्य प्रसंस्करण व्यवसाय शुरू करें"
    },
    "summary": {
      "en": "Work from validated buyer needs to a repeatable product and cost model. Avoid committing capital before checking demand and production feasibility.",
      "hi": "पुष्टि की हुई खरीदार आवश्यकता से दोहराने योग्य उत्पाद और लागत मॉडल बनाएँ। माँग और निर्माण व्यवहार्यता से पहले पूँजी न लगाएँ।"
    },
    "path": "/processing-cost",
    "sector": null,
    "steps": [
      {
        "title": {
          "en": "Identify a paying customer",
          "hi": "भुगतान करने वाला ग्राहक पहचानें"
        },
        "body": {
          "en": "Choose a narrow customer group and speak to prospective buyers about current products, purchase frequency, quality problems and acceptable price. Treat verbal interest as a hypothesis until a paid trial.",
          "hi": "सीमित ग्राहक समूह चुनें और मौजूदा उत्पाद, खरीद आवृत्ति, गुणवत्ता समस्या और स्वीकार्य मूल्य पर बात करें। भुगतान वाले ट्रायल तक रुचि को अनुमान मानें।"
        }
      },
      {
        "title": {
          "en": "Define the minimum viable product",
          "hi": "न्यूनतम व्यवहार्य उत्पाद तय करें"
        },
        "body": {
          "en": "Select one or two product variants and define measurable acceptance criteria. Use a small production trial to check consistency and cost before expanding the range.",
          "hi": "एक या दो प्रकार चुनें और मापने योग्य स्वीकृति मानक तय करें। श्रेणी बढ़ाने से पहले छोटे ट्रायल में गुणवत्ता और लागत जाँचें।"
        }
      },
      {
        "title": {
          "en": "Compare make versus buy",
          "hi": "स्वयं निर्माण और आउटसोर्सिंग तुलना करें"
        },
        "body": {
          "en": "Compare contract manufacturing against owning equipment, including utilization, capital, maintenance, cleaning, labour and quality staff. Check how much output must sell to cover each model's fixed costs.",
          "hi": "अनुबंध निर्माण और अपने उपकरण में उपयोग, पूँजी, रखरखाव, सफाई, श्रम और गुणवत्ता कर्मचारी तुलना करें। स्थिर लागत के लिए जरूरी बिक्री निकालें।"
        }
      },
      {
        "title": {
          "en": "Prepare applicable compliance",
          "hi": "लागू अनुपालन तैयार करें"
        },
        "body": {
          "en": "Consult official food business resources and qualified advisers about licensing, product classification, labels and market-specific requirements. Do not assume one approval covers every product and facility.",
          "hi": "लाइसेंस, उत्पाद वर्गीकरण, लेबल और बाजार आवश्यकताओं के लिए आधिकारिक स्रोत व योग्य सलाहकार से बात करें। एक मंजूरी सभी उत्पाद व सुविधा पर लागू न मानें।"
        }
      },
      {
        "title": {
          "en": "Launch with controlled risk",
          "hi": "नियंत्रित जोखिम से लॉन्च करें"
        },
        "body": {
          "en": "Set a pilot budget, record batch performance, track actual sales and returns, and review contribution after all variable costs. Increase production only after repeat purchases and stable quality.",
          "hi": "पायलट बजट तय करें, बैच रिकॉर्ड, वास्तविक बिक्री व वापसी और सभी परिवर्ती लागत के बाद योगदान देखें। दोबारा खरीद और स्थिर गुणवत्ता के बाद उत्पादन बढ़ाएँ।"
        }
      }
    ],
    "checklist": [
      {
        "en": "Validate demand with paid orders",
        "hi": "भुगतान ऑर्डर से माँग जाँचें"
      },
      {
        "en": "Measure saleable pilot yield",
        "hi": "बिक्री योग्य पायलट उपज मापें"
      },
      {
        "en": "Confirm applicable compliance",
        "hi": "लागू अनुपालन जाँचें"
      },
      {
        "en": "Calculate contribution and cash needs",
        "hi": "योगदान और नकद आवश्यकता निकालें"
      }
    ]
  },
  {
    "id": "cost",
    "title": {
      "en": "Calculate real processing costs",
      "hi": "वास्तविक प्रसंस्करण लागत निकालें"
    },
    "summary": {
      "en": "Build a cost model from a representative batch and stress-test assumptions. Keep cost estimates distinct from confirmed supplier prices.",
      "hi": "प्रतिनिधि बैच से लागत मॉडल बनाएँ और मान्यताएँ जाँचें। अनुमान को पुष्टि वाले सप्लायर मूल्य से अलग रखें।"
    },
    "path": "/processing-cost",
    "sector": null,
    "steps": [
      {
        "title": {
          "en": "Record input costs",
          "hi": "इनपुट लागत दर्ज करें"
        },
        "body": {
          "en": "Capture ingredient purchases, freight, labour, utilities, cleaning and packaging using the same batch boundary. Keep tax treatment consistent and confirm it with a qualified adviser.",
          "hi": "समान बैच सीमा में सामग्री, भाड़ा, श्रम, ऊर्जा, सफाई और पैकेजिंग दर्ज करें। कर आधार समान रखें और योग्य सलाहकार से जाँचें।"
        }
      },
      {
        "title": {
          "en": "Use saleable output",
          "hi": "बिक्री योग्य उत्पादन उपयोग करें"
        },
        "body": {
          "en": "Divide total batch cost by usable finished output, not raw input weight. Exclude rejects and record unavoidable moisture loss, trimming and samples separately.",
          "hi": "कुल बैच लागत को कच्चे वजन नहीं, उपयोगी तैयार उत्पादन से भाग दें। खराब माल अलग करें तथा नमी नुकसान, कटाई और नमूने दर्ज करें।"
        }
      },
      {
        "title": {
          "en": "Add channel costs",
          "hi": "चैनल लागत जोड़ें"
        },
        "body": {
          "en": "Estimate payment charges where applicable, delivery, distributor margin, returns and discounts. Compare net revenue after channel deductions with variable cost per saleable unit.",
          "hi": "लागू भुगतान शुल्क, डिलीवरी, वितरक मार्जिन, वापसी और छूट अनुमानित करें। चैनल कटौती के बाद राजस्व की प्रति बिक्री योग्य इकाई लागत से तुलना करें।"
        }
      },
      {
        "title": {
          "en": "Calculate sensitivity and break-even",
          "hi": "संवेदनशीलता और ब्रेक-ईवन निकालें"
        },
        "body": {
          "en": "Run base, adverse and improved scenarios using different raw material prices, yields and selling prices. Break-even estimates are meaningful only when contribution per unit is positive.",
          "hi": "कच्चा माल मूल्य, उपज और बिक्री मूल्य बदलकर सामान्य, प्रतिकूल और बेहतर स्थिति जाँचें। प्रति इकाई योगदान सकारात्मक हो तभी ब्रेक-ईवन अर्थपूर्ण है।"
        }
      },
      {
        "title": {
          "en": "Plan working capital",
          "hi": "कार्यशील पूँजी योजना"
        },
        "body": {
          "en": "Estimate stock holding and the timing of supplier payments, production, delivery and customer receipts. A profitable batch can still create a cash shortfall if payment arrives late.",
          "hi": "स्टॉक अवधि तथा सप्लायर भुगतान, उत्पादन, डिलीवरी और ग्राहक प्राप्ति का समय अनुमानित करें। लाभ वाला बैच भी देर से भुगतान पर नकद कमी बना सकता है।"
        }
      }
    ],
    "checklist": [
      {
        "en": "Record actual batch costs",
        "hi": "वास्तविक बैच लागत दर्ज करें"
      },
      {
        "en": "Measure saleable output",
        "hi": "बिक्री योग्य उत्पादन मापें"
      },
      {
        "en": "Compare three cost scenarios",
        "hi": "तीन लागत स्थिति तुलना करें"
      },
      {
        "en": "Plan cash before production",
        "hi": "उत्पादन से पहले नकद योजना बनाएँ"
      }
    ]
  },
  {
    "id": "export",
    "title": {
      "en": "Prepare for food export enquiries",
      "hi": "खाद्य निर्यात पूछताछ की तैयारी"
    },
    "summary": {
      "en": "Export feasibility depends on destination-specific requirements, product evidence and logistics economics. Treat a buyer enquiry as the start of due diligence.",
      "hi": "निर्यात व्यवहार्यता गंतव्य की आवश्यकताओं, उत्पाद प्रमाण और लॉजिस्टिक्स लागत पर निर्भर है। खरीदार पूछताछ को जाँच की शुरुआत मानें।"
    },
    "path": "/learn",
    "sector": null,
    "steps": [
      {
        "title": {
          "en": "Define destination and product",
          "hi": "गंतव्य और उत्पाद तय करें"
        },
        "body": {
          "en": "Specify product, pack, intended destination, sales channel and buyer requirements. Use official export and destination authority resources to identify applicable rules and documentation.",
          "hi": "उत्पाद, पैक, गंतव्य, बिक्री चैनल और खरीदार आवश्यकता तय करें। लागू नियम व दस्तावेज आधिकारिक निर्यात और गंतव्य स्रोत से पहचानें।"
        }
      },
      {
        "title": {
          "en": "Check buyer and counterparty",
          "hi": "खरीदार और पक्ष की जाँच"
        },
        "body": {
          "en": "Verify the legal company identity, contact channel, trade references and payment arrangements independently. Avoid accepting unusual advance-fee requests or last-minute bank detail changes.",
          "hi": "कानूनी कंपनी पहचान, संपर्क, व्यापार संदर्भ और भुगतान स्वतंत्र रूप से जाँचें। असामान्य अग्रिम शुल्क या अंतिम समय बैंक बदलाव से सावधान रहें।"
        }
      },
      {
        "title": {
          "en": "Prepare product evidence",
          "hi": "उत्पाद प्रमाण तैयार करें"
        },
        "body": {
          "en": "Confirm buyer specification, applicable testing, shelf-life support, pack requirements and label review. Check whether the requested laboratory report is accepted for that destination and use.",
          "hi": "खरीदार विनिर्देश, लागू परीक्षण, शेल्फ लाइफ प्रमाण, पैक और लेबल समीक्षा जाँचें। रिपोर्ट गंतव्य और उपयोग के लिए स्वीकार है या नहीं तय करें।"
        }
      },
      {
        "title": {
          "en": "Compare landed export economics",
          "hi": "निर्यात की कुल लागत तुलना करें"
        },
        "body": {
          "en": "Obtain actual freight, insurance, documentation, customs handling and destination cost estimates. Define the agreed delivery term, responsibility boundaries, currency and validity of the price.",
          "hi": "वास्तविक भाड़ा, बीमा, दस्तावेज, कस्टम और गंतव्य खर्च लें। डिलीवरी शर्त, जिम्मेदारी सीमा, मुद्रा और कीमत वैधता तय करें।"
        }
      },
      {
        "title": {
          "en": "Run a controlled first shipment",
          "hi": "नियंत्रित पहला शिपमेंट करें"
        },
        "body": {
          "en": "Use qualified logistics and trade advice for documentation and shipment requirements. Agree inspection, discrepancy and payment procedures before dispatch and retain shipment records.",
          "hi": "दस्तावेज और शिपमेंट के लिए योग्य लॉजिस्टिक्स व व्यापार सलाह लें। प्रेषण से पहले निरीक्षण, अंतर और भुगतान प्रक्रिया तय करें तथा रिकॉर्ड रखें।"
        }
      }
    ],
    "checklist": [
      {
        "en": "Check destination requirements",
        "hi": "गंतव्य आवश्यकताएँ जाँचें"
      },
      {
        "en": "Verify buyer identity",
        "hi": "खरीदार पहचान जाँचें"
      },
      {
        "en": "Confirm testing and label evidence",
        "hi": "परीक्षण और लेबल प्रमाण जाँचें"
      },
      {
        "en": "Agree payment and delivery responsibilities",
        "hi": "भुगतान और डिलीवरी जिम्मेदारी तय करें"
      }
    ]
  }
  ,
  {
    id: "compliance",
    title: {
      en: "Build food safety and compliance readiness",
      hi: "खाद्य सुरक्षा और अनुपालन की तैयारी करें"
    },
    summary: {
      en: "Map your real products, activities and facility before investing. Build documented controls and verify current requirements with official authorities and qualified specialists.",
      hi: "निवेश से पहले वास्तविक उत्पाद, गतिविधियाँ और सुविधा स्पष्ट करें। लिखित नियंत्रण बनाएँ और वर्तमान आवश्यकताएँ आधिकारिक प्राधिकरण व योग्य विशेषज्ञ से जाँचें।"
    },
    path: "/learn",
    sector: null,
    steps: [
      {
        title: {
          en: "Map the business you will actually operate",
          hi: "वास्तविक व्यवसाय गतिविधियाँ स्पष्ट करें"
        },
        body: {
          en: "List every product, process, site, storage activity, sales channel and destination market. Licensing and technical obligations can differ by activity, product and facility; do not assume one registration or certificate covers every operation.",
          hi: "हर उत्पाद, प्रक्रिया, स्थल, भंडारण गतिविधि, बिक्री चैनल और लक्षित बाजार लिखें। लाइसेंस और तकनीकी दायित्व गतिविधि, उत्पाद व सुविधा के अनुसार बदल सकते हैं; एक पंजीकरण को हर काम के लिए पर्याप्त न मानें।"
        }
      },
      {
        title: {
          en: "Verify the applicable licence or registration",
          hi: "लागू लाइसेंस या पंजीकरण की पुष्टि करें"
        },
        body: {
          en: "Use the current FSSAI and FoSCoS official resources to identify the correct application route for your business. Confirm the activity, premises, capacity and supporting documents with the authority or a qualified compliance professional before applying.",
          hi: "अपने व्यवसाय के लिए सही आवेदन प्रक्रिया पहचानने हेतु FSSAI और FoSCoS के वर्तमान आधिकारिक स्रोत देखें। आवेदन से पहले गतिविधि, परिसर, क्षमता और दस्तावेज संबंधित प्राधिकरण या योग्य अनुपालन विशेषज्ञ से जाँचें।"
        }
      },
      {
        title: {
          en: "Create a practical food safety control plan",
          hi: "व्यावहारिक खाद्य सुरक्षा नियंत्रण योजना बनाएँ"
        },
        body: {
          en: "Document supplier approval, incoming checks, potable water, cleaning and sanitation, pest control, personnel hygiene, allergen segregation, temperature controls, equipment maintenance and corrective action. Assign an owner and record frequency for each control that applies to your process.",
          hi: "सप्लायर स्वीकृति, कच्चे माल जाँच, सुरक्षित पानी, सफाई, कीट नियंत्रण, कर्मचारी स्वच्छता, एलर्जी पृथक्करण, तापमान नियंत्रण, उपकरण रखरखाव और सुधारात्मक कार्रवाई दर्ज करें। लागू नियंत्रणों के लिए जिम्मेदार व्यक्ति और रिकॉर्ड की आवृत्ति तय करें।"
        }
      },
      {
        title: {
          en: "Control product specifications and labels",
          hi: "उत्पाद विनिर्देश और लेबल नियंत्रित करें"
        },
        body: {
          en: "Maintain an approved formula, ingredient specification, allergen assessment, pack specification and label revision for each product. Have mandatory declarations, claims, shelf-life statements and destination-specific wording reviewed against current rules by a qualified specialist before printing or sale.",
          hi: "हर उत्पाद के लिए स्वीकृत फॉर्मूला, सामग्री विनिर्देश, एलर्जी मूल्यांकन, पैक विनिर्देश और लेबल संस्करण रखें। छपाई या बिक्री से पहले अनिवार्य घोषणाएँ, दावे, शेल्फ लाइफ और गंतव्य-विशिष्ट भाषा वर्तमान नियमों के अनुसार योग्य विशेषज्ञ से जाँचें।"
        }
      },
      {
        title: {
          en: "Link testing, batches and corrective action",
          hi: "परीक्षण, बैच और सुधारात्मक कार्रवाई जोड़ें"
        },
        body: {
          en: "Select tests for the product matrix and risk, then verify the laboratory's current scope for the exact method. Link incoming materials, production records, test reports and dispatches to traceable lot identifiers. Define how complaints, non-conforming stock, withdrawal and recall decisions are escalated and recorded.",
          hi: "उत्पाद और जोखिम के अनुसार परीक्षण चुनें तथा सटीक विधि के लिए प्रयोगशाला का वर्तमान दायरा जाँचें। कच्चे माल, उत्पादन रिकॉर्ड, परीक्षण रिपोर्ट और प्रेषण को ट्रेस करने योग्य बैच पहचान से जोड़ें। शिकायत, असंगत स्टॉक, वापसी और रिकॉल निर्णय दर्ज करने की प्रक्रिया तय करें।"
        }
      },
      {
        title: {
          en: "Review the system when anything changes",
          hi: "बदलाव होने पर प्रणाली की समीक्षा करें"
        },
        body: {
          en: "Reassess controls when you add a product, change a supplier, alter a recipe, move premises, change packaging or enter a new market. Keep dated approvals, training records, monitoring results and corrective actions so the system can be audited and improved.",
          hi: "नया उत्पाद जोड़ने, सप्लायर या रेसिपी बदलने, परिसर बदलने, पैकेजिंग बदलने या नए बाजार में जाने पर नियंत्रणों की दोबारा समीक्षा करें। दिनांकित स्वीकृति, प्रशिक्षण, निगरानी परिणाम और सुधार रिकॉर्ड रखें ताकि प्रणाली की जाँच और सुधार हो सके।"
        }
      }
    ],
    checklist: [
      { en: "List products, processes, sites and target markets", hi: "उत्पाद, प्रक्रिया, स्थल और बाजार सूचीबद्ध करें" },
      { en: "Confirm the correct official licensing route", hi: "सही आधिकारिक लाइसेंस प्रक्रिया की पुष्टि करें" },
      { en: "Assign owners to hygiene and process controls", hi: "स्वच्छता और प्रक्रिया नियंत्रण के जिम्मेदार तय करें" },
      { en: "Approve product specifications and label revisions", hi: "उत्पाद विनिर्देश और लेबल संस्करण स्वीकार करें" },
      { en: "Link test evidence, batch records and recall actions", hi: "परीक्षण प्रमाण, बैच रिकॉर्ड और रिकॉल कार्रवाई जोड़ें" }
    ]
  }
];

export const guideSources = [
  {name:"FSSAI Food Business Services",url:"https://www.fssai.gov.in/business"},
  {name:"FoSCoS",url:"https://foscos.fssai.gov.in/"},
  {name:"FSSAI Food Laboratories",url:"https://www.fssai.gov.in/food-testing/food-laboratories"},
  {name:"APEDA Exporter Directory",url:"https://apeda.gov.in/exporter-directory"}
] as const;

export function getGuide(id:string) {
  return guides.find(guide=>guide.id===id);
}
