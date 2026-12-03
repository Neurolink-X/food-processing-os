import Link from "next/link";
import {getGuide} from "../lib/food-business-guides";

const editorialContent = {
  "shop": [
    "Food that fits your everyday needs",
    "रोज़मर्रा की ज़रूरतों के लिए खाद्य उत्पाद",
    "Make a more informed purchase by comparing pack size, seller terms and delivery city before checkout.",
    "खरीदने से पहले पैक का आकार, विक्रेता की शर्तें और डिलीवरी शहर की तुलना करें।",
    [
      "Choose the right pack",
      "सही पैक चुनें",
      "Compare net quantity and unit price rather than only the advertised price.",
      "केवल विज्ञापित मूल्य नहीं, शुद्ध मात्रा और प्रति इकाई मूल्य की तुलना करें।"
    ],
    [
      "Check delivery and terms",
      "डिलीवरी और शर्तें देखें",
      "Confirm the service city, lead time and return conditions for each offer.",
      "हर ऑफर का शहर, समय और वापसी की शर्तें देखें।"
    ],
    [
      "Complete payment safely",
      "सुरक्षित भुगतान करें",
      "Follow the order-specific manual UPI instructions and retain your payment reference.",
      "ऑर्डर के मैनुअल UPI निर्देशों का पालन करें और भुगतान संदर्भ रखें।"
    ],
    [
      "Is stock guaranteed?",
      "क्या स्टॉक निश्चित है?",
      "The server confirms stock and total at checkout. A published offer is not a reservation.",
      "चेकआउट पर सर्वर स्टॉक और कुल राशि की पुष्टि करता है। प्रकाशित ऑफर आरक्षण नहीं है।"
    ]
  ],
  "ingredients": [
    "Source with confidence, not guesswork",
    "सही जानकारी के साथ सामग्री खरीदें",
    "Start with the specification your recipe needs, then evaluate suppliers on the complete delivered cost.",
    "रेसिपी की आवश्यक गुणवत्ता तय करें और कुल डिलीवरी लागत पर आपूर्तिकर्ताओं की तुलना करें।",
    [
      "Define your requirement",
      "अपनी आवश्यकता तय करें",
      "Specify grade, moisture, particle size, allergens and target quantity where relevant.",
      "ग्रेड, नमी, कण आकार, एलर्जी और आवश्यक मात्रा तय करें।"
    ],
    [
      "Compare commercial terms",
      "व्यावसायिक शर्तें तुलना करें",
      "Review minimum order, packaging, freight, lead time and quotation validity.",
      "न्यूनतम ऑर्डर, पैकेजिंग, भाड़ा, समय और कोटेशन की वैधता देखें।"
    ],
    [
      "Ask for evidence",
      "प्रमाण माँगें",
      "Request a representative sample, certificate of analysis and lot traceability before commitment.",
      "खरीद से पहले नमूना, विश्लेषण प्रमाणपत्र और बैच ट्रेसबिलिटी माँगें।"
    ],
    [
      "How do I request a quote?",
      "कोटेशन कैसे माँगें?",
      "Choose a published offer and use its request action to send your requirements.",
      "प्रकाशित ऑफर चुनकर अनुरोध बटन से अपनी आवश्यकताएँ भेजें।"
    ]
  ],
  "catalog": [
    "Turn specifications into better purchasing decisions",
    "तकनीकी जानकारी से बेहतर खरीद निर्णय",
    "Use the catalogue to understand product families and compare actual supplier offers.",
    "उत्पाद श्रेणियाँ समझने और वास्तविक आपूर्तिकर्ता ऑफर तुलना करने के लिए कैटलॉग उपयोग करें।",
    [
      "Compare like for like",
      "समान उत्पादों की तुलना",
      "Compare grade, composition and relevant test methods before comparing prices.",
      "कीमत से पहले ग्रेड, संरचना और परीक्षण विधि की तुलना करें।"
    ],
    [
      "Know the commercial unit",
      "व्यावसायिक इकाई समझें",
      "Confirm whether prices refer to kilograms, packs or another unit and check order minimums.",
      "मूल्य की इकाई और न्यूनतम ऑर्डर की पुष्टि करें।"
    ],
    [
      "Record your selection",
      "अपनी पसंद दर्ज करें",
      "Retain specifications and accepted quote terms for receiving and quality checks.",
      "प्राप्ति और गुणवत्ता जाँच के लिए विनिर्देश और स्वीकृत शर्तें रखें।"
    ],
    [
      "Does a catalogue entry guarantee supply?",
      "क्या कैटलॉग से आपूर्ति निश्चित है?",
      "No. Availability depends on published eligible offers and their current terms.",
      "नहीं। उपलब्धता प्रकाशित पात्र ऑफर और उनकी वर्तमान शर्तों पर निर्भर है।"
    ]
  ],
  "harvest": [
    "From harvest planning to reliable sourcing",
    "फसल योजना से भरोसेमंद सोर्सिंग तक",
    "Plan crop procurement around actual harvest windows, collection points and quality requirements.",
    "फसल की उपलब्धता, संग्रह स्थान और गुणवत्ता आवश्यकताओं के आधार पर खरीद की योजना बनाएँ।",
    [
      "Plan season and volume",
      "मौसम और मात्रा तय करें",
      "Match harvest windows to processing capacity and storage limits.",
      "फसल समय को प्रसंस्करण क्षमता और भंडारण सीमा से मिलाएँ।"
    ],
    [
      "Agree on grade",
      "ग्रेड तय करें",
      "Document size, moisture, defects, sampling and rejection criteria.",
      "आकार, नमी, दोष, नमूना और अस्वीकृति मानदंड लिखें।"
    ],
    [
      "Plan collection",
      "संग्रह की योजना",
      "Clarify weighing, transport, handling and responsibility for losses.",
      "वजन, परिवहन, हैंडलिंग और नुकसान की जिम्मेदारी स्पष्ट करें।"
    ],
    [
      "Is indicative price final?",
      "क्या सांकेतिक मूल्य अंतिम है?",
      "No. Confirm quantity, quality and commercial terms with the supplier.",
      "नहीं। मात्रा, गुणवत्ता और शर्तें आपूर्तिकर्ता से तय करें।"
    ]
  ],
  "manufacturers": [
    "Bring your next food product to life",
    "अपना अगला खाद्य उत्पाद बनाएँ",
    "Go from product brief to a manufacturing discussion with clear volume, quality and packaging expectations.",
    "उत्पाद विवरण से निर्माण चर्चा तक मात्रा, गुणवत्ता और पैकेजिंग की अपेक्षाएँ स्पष्ट रखें।",
    [
      "Create your product brief",
      "उत्पाद विवरण बनाएँ",
      "Define formulation goals, target pack, estimated batch volume and launch timeline.",
      "फॉर्मूलेशन लक्ष्य, पैक, बैच मात्रा और लॉन्च समय तय करें।"
    ],
    [
      "Evaluate the facility",
      "निर्माण सुविधा का मूल्यांकन",
      "Ask about equipment, allergen separation, capacity and applicable licence scope.",
      "उपकरण, एलर्जी पृथक्करण, क्षमता और लाइसेंस दायरा पूछें।"
    ],
    [
      "Validate a pilot batch",
      "पायलट बैच जाँचें",
      "Agree on sample acceptance, yield, shelf-life assessment and change control before scale-up.",
      "बड़े उत्पादन से पहले नमूना स्वीकृति, उपज, शेल्फ लाइफ और बदलाव नियंत्रण तय करें।"
    ],
    [
      "Is directory inclusion an endorsement?",
      "क्या निर्देशिका में होना समर्थन है?",
      "No. Independently verify facility capabilities, documents and contractual terms.",
      "नहीं। सुविधा क्षमता, दस्तावेज और अनुबंध की स्वतंत्र पुष्टि करें।"
    ]
  ],
  "laboratory": [
    "Build quality into every batch",
    "हर बैच में गुणवत्ता सुनिश्चित करने की योजना",
    "Choose testing based on the product, intended market and specific risk rather than a generic test bundle.",
    "सामान्य परीक्षण पैक के बजाय उत्पाद, बाज़ार और जोखिम के अनुसार परीक्षण चुनें।",
    [
      "Specify the test",
      "परीक्षण तय करें",
      "State the sample matrix, analyte, method and required reporting limit.",
      "नमूना प्रकार, परीक्षण तत्व, विधि और रिपोर्टिंग सीमा बताएं।"
    ],
    [
      "Confirm laboratory scope",
      "प्रयोगशाला दायरा जाँचें",
      "Check applicable accreditation scope, sample handling and turnaround before sending material.",
      "नमूना भेजने से पहले मान्यता दायरा, हैंडलिंग और समय जाँचें।"
    ],
    [
      "Review results with an expert",
      "विशेषज्ञ से परिणाम समीक्षा",
      "Link the report to the correct lot and seek qualified interpretation before release decisions.",
      "रिपोर्ट को सही बैच से जोड़ें और रिलीज़ से पहले योग्य विशेषज्ञ की राय लें।"
    ],
    [
      "Does a report approve the product?",
      "क्या रिपोर्ट उत्पाद को मंजूरी देती है?",
      "A report covers the tested sample and scope; it is not blanket regulatory approval.",
      "रिपोर्ट परीक्षण किए गए नमूने और दायरे तक सीमित है; यह पूर्ण नियामक मंजूरी नहीं है।"
    ]
  ],
  "packaging": [
    "Make packaging work harder for your brand",
    "अपने ब्रांड के लिए बेहतर पैकेजिंग",
    "Balance shelf presentation with barrier performance, food-contact suitability and packing-line compatibility.",
    "शेल्फ प्रस्तुति के साथ सुरक्षा गुण, खाद्य संपर्क उपयुक्तता और मशीन अनुकूलता संतुलित करें।",
    [
      "Choose the right format",
      "सही प्रारूप चुनें",
      "Compare pouch, bottle, jar or carton against product and distribution needs.",
      "उत्पाद और वितरण के अनुसार पाउच, बोतल, जार या कार्टन तुलना करें।"
    ],
    [
      "Prepare the artwork brief",
      "आर्टवर्क विवरण बनाएँ",
      "Record dimensions, printing method, mandatory label information and version.",
      "आकार, प्रिंट विधि, आवश्यक लेबल जानकारी और संस्करण लिखें।"
    ],
    [
      "Test before ordering",
      "ऑर्डर से पहले जाँचें",
      "Request samples and evaluate seal, barrier, transport and filling performance.",
      "नमूने लेकर सील, सुरक्षा गुण, परिवहन और भराई का परीक्षण करें।"
    ],
    [
      "Is an artwork preview print-ready?",
      "क्या आर्टवर्क सीधे प्रिंट योग्य है?",
      "Not automatically. Obtain supplier proofs and qualified label review first.",
      "स्वतः नहीं। पहले सप्लायर प्रूफ और योग्य लेबल समीक्षा प्राप्त करें।"
    ]
  ],
  "studio": [
    "Create a brand with a clear product story",
    "स्पष्ट उत्पाद कहानी वाला ब्रांड बनाएँ",
    "Use the studio to explore a packaging concept before sending it to a packaging or manufacturing partner.",
    "पैकेजिंग या निर्माण साझेदार को भेजने से पहले स्टूडियो में अवधारणा तैयार करें।",
    [
      "Position your product",
      "उत्पाद की पहचान तय करें",
      "Define the audience, use occasion and genuine differentiators.",
      "लक्षित ग्राहक, उपयोग और वास्तविक विशेषताएँ तय करें।"
    ],
    [
      "Design with information hierarchy",
      "जानकारी क्रम में रखें",
      "Prioritise product name, variant, quantity and legibility on the pack.",
      "पैक पर नाम, प्रकार, मात्रा और पठनीयता को प्राथमिकता दें।"
    ],
    [
      "Prepare for production",
      "उत्पादन की तैयारी",
      "Validate dimensions, print proofs, food-contact material and required declarations with specialists.",
      "आकार, प्रिंट प्रूफ, खाद्य संपर्क सामग्री और घोषणाएँ विशेषज्ञ से जाँचें।"
    ],
    [
      "Can I sell from this preview?",
      "क्या इस प्रीव्यू से बिक्री कर सकते हैं?",
      "The preview is a concept only, not approved artwork or regulatory clearance.",
      "प्रीव्यू केवल अवधारणा है, स्वीकृत आर्टवर्क या नियामक मंजूरी नहीं।"
    ]
  ],
  "learn": [
    "Build practical food business knowledge",
    "व्यावहारिक खाद्य व्यवसाय ज्ञान विकसित करें",
    "Work through a realistic project from raw material selection to pilot economics and launch readiness.",
    "कच्चे माल से पायलट लागत और लॉन्च तैयारी तक वास्तविक परियोजना पर काम करें।",
    [
      "Validate demand",
      "माँग की पुष्टि करें",
      "Interview potential buyers, compare alternatives and test willingness to pay with a small pilot.",
      "संभावित खरीदारों से बात करें, विकल्प तुलना करें और छोटे पायलट से भुगतान इच्छा जाँचें।"
    ],
    [
      "Understand unit economics",
      "इकाई लागत समझें",
      "Include losses, labour, packaging, overhead, freight and returns in your cost model.",
      "लागत में नुकसान, श्रम, पैकेजिंग, ओवरहेड, भाड़ा और वापसी शामिल करें।"
    ],
    [
      "Prepare a controlled launch",
      "नियंत्रित लॉन्च तैयार करें",
      "Record batch specifications, supplier evidence, label review and feedback before scaling.",
      "विस्तार से पहले बैच विनिर्देश, सप्लायर प्रमाण, लेबल समीक्षा और प्रतिक्रिया दर्ज करें।"
    ],
    [
      "Are these guides professional approvals?",
      "क्या ये गाइड विशेषज्ञ मंजूरी हैं?",
      "No. They are educational starting points; obtain qualified product-specific advice.",
      "नहीं। ये सीखने की शुरुआत हैं; उत्पाद के लिए योग्य विशेषज्ञ की सलाह लें।"
    ]
  ],
  "cost": [
    "Know your numbers before scaling",
    "विस्तार से पहले लागत समझें",
    "Use estimates to test business assumptions and replace them with actual quotes and pilot-batch records.",
    "व्यावसायिक अनुमान जाँचें और वास्तविक कोटेशन व पायलट बैच रिकॉर्ड से बदलें।",
    [
      "Capture real inputs",
      "वास्तविक इनपुट दर्ज करें",
      "Enter raw material, energy, labour, packaging and overhead costs consistently.",
      "कच्चा माल, ऊर्जा, श्रम, पैकेजिंग और ओवरहेड लागत समान आधार पर दर्ज करें।"
    ],
    [
      "Stress-test yield",
      "उपज में बदलाव जाँचें",
      "Compare a base case with higher raw material costs and lower saleable yield.",
      "सामान्य स्थिति की तुलना अधिक कच्चे माल लागत और कम बिक्री योग्य उपज से करें।"
    ],
    [
      "Evaluate working capital",
      "कार्यशील पूँजी का मूल्यांकन",
      "Allow for stock holding, buyer payment delays and production lead times.",
      "स्टॉक अवधि, खरीदार भुगतान देरी और उत्पादन समय को ध्यान में रखें।"
    ],
    [
      "Is the estimate a binding quote?",
      "क्या अनुमान बाध्यकारी कोटेशन है?",
      "No. Confirm supplier, production and tax assumptions independently before commitment.",
      "नहीं। निर्णय से पहले आपूर्ति, उत्पादन और कर संबंधी अनुमान जाँचें।"
    ]
  ]
} as const;

export function PageEditorial({locale,kind}:{locale:"en"|"hi";kind:keyof typeof editorialContent}){
 const guideId:Record<keyof typeof editorialContent,string>={shop:"retail",ingredients:"ingredients",catalog:"ingredients",harvest:"farm",manufacturers:"manufacturing",laboratory:"laboratory",packaging:"packaging",studio:"private-label",learn:"launch",cost:"cost"};
 const guide=getGuide(guideId[kind]);
 const content=editorialContent[kind], offset=locale==="hi"?1:0;
 const [a,b,c,d]=content.slice(4) as unknown as readonly (readonly string[])[];
 const t=(en:string,hi:string)=>locale==="hi"?hi:en;
 return <section className="page-editorial purpose-page-help" aria-label={content[offset]}>
  <div className="page-editorial-intro"><p className="editorial-kicker">{t("PRACTICAL GUIDANCE","व्यावहारिक मार्गदर्शन")}</p><h2>{content[offset]}</h2><p>{content[2+offset]}</p></div>
  <details className="purpose-help-details" open={kind==="learn"?true:undefined}><summary>{t("How to get the most from this service","इस सेवा का बेहतर उपयोग कैसे करें")}</summary><div className="page-editorial-steps">{[a,b,c].map((step,index)=><article key={step[0]}><span aria-hidden="true">0{index+1}</span><h3>{step[offset]}</h3><p>{step[2+offset]}</p></article>)}</div></details>
  <details className="purpose-help-details"><summary>{d[offset]}</summary><p>{d[2+offset]}</p></details>
  {guide&&<div className="fz-guide-teaser"><h3>{guide.title[locale]}</h3><p>{guide.summary[locale]}</p><Link className="fz-outline-button" href={`/${locale}/learn/${guide.id}`}>{t("Step-by-step guide","चरणबद्ध गाइड")} ↗</Link></div>}
  {kind!=="learn"&&<Link className="editorial-secondary" href={`/${locale}/learn`}>{t("More food business guides","अन्य खाद्य व्यवसाय गाइड")} →</Link>}
 </section>;
}
