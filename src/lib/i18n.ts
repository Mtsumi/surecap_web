export type Locale = "en" | "fr";

export const messages = {
  en: {
    title: "Rental application",
    subtitle: "Please select a building and fill in the required fields.",
    subtitleFromListing: "Fill in the required fields.",
    stepBuilding: "Building",
    stepUnit: "Unit",
    stepContact: "Contact",
    stepDocuments: "Documents",
    stepPersonal: "Personal",
    stepAddresses: "Address",
    stepHousing: "Housing",
    stepReferences: "Income",
    stepOther: "Other",
    stepReview: "Review",
    noBuildings: "No apartments are available right now. Please check back soon.",
    selectBuilding: "Choose a building",
    selectUnit: "Choose an apartment",
    contactInfo: "Your contact details",
    contactInfoHint:
      "We only need your name, email, and phone for now so we can reach you if you do not finish.",
    documentsGateTitle: "ID and payslip",
    documentsGateHint:
      "Upload a real photo of your ID and a recent payslip. You cannot continue until both are accepted.",
    documentsGateBlocked:
      "We could not verify your ID or payslip. Please contact us if you are having trouble.",
    documentsGateContactUs: "Contact us",
    earlyPayslipHint:
      "Upload a clear photo or PDF of a recent payslip. Bank statements are not enough on this step.",
    personalInfo: "Personal information",
    personalDetailsHint: "Date of birth and optional social profiles.",
    givenName: "Given name",
    familyName: "Family name",
    dateOfBirth: "Date of birth",
    email: "Email",
    phone: "Phone",
    addresses: "Address history",
    currentAddress: "Current address",
    previousAddress: "Previous address (optional)",
    housing: "Housing details",
    leaseInName: "Is the lease in your name?",
    leaseInNameHint:
      "We use this when contacting your current landlord for a reference.",
    housingStatus: "Current housing",
    housingRenting: "I am renting",
    housingOwnHome: "I own my home",
    housingOwnHomeHint:
      "You can skip landlord and lease details if you own your current home.",
    addressLivedHere: "Lived here",
    addressLivedFrom: "From",
    addressLivedTo: "To",
    stillAtCurrentAddress: "I still live at this address",
    yes: "Yes",
    no: "No",
    moveInDate: "Desired move-in date",
    rentingWithOthers: "Renting with someone else?",
    coTenantNames: "Co-tenant name(s) — same spelling as on their application",
    roommateName: "Roommate name",
    roommateEmail: "Roommate email",
    addRoommate: "Add another roommate",
    removeRoommate: "Remove",
    guarantorOptional: "Guarantor (optional)",
    guarantorRecommendedTitle: "Guarantor recommended (Quebec)",
    guarantorName: "Guarantor name",
    guarantorPhone: "Guarantor phone",
    includeGuarantor: "Add a guarantor",
    references: "Income",
    landlordPhone: "Current landlord phone",
    landlordName: "Current landlord name",
    previousLandlordPhone: "Previous landlord phone",
    previousLandlordName: "Previous landlord name",
    previousLandlordMissingTitle:
      "No previous landlord contact: forgot, or none to provide?",
    previousLandlordMissingBody:
      "Go back to enter a name and phone, or continue if you have none to provide.",
    previousLandlordGoBack: "Go back and enter it",
    previousLandlordContinueNone: "Continue without previous landlord contact",
    previousLandlordNoneNoted: "No previous landlord contact provided",
    hrPhone: "HR contact phone",
    hrName: "HR contact name",
    employerName: "Employer (company name)",
    referencesNote:
      "Tell us about your employment and upload proof of income. We may also call the references below.",
    incomeDocumentsTitle: "Proof of income",
    incomeDocumentsHint:
      "Take a photo of the full page (A4 frame) or upload a PDF. Employed: your most recent pay slip (up to two more optional), plus optional proof of additional income. Self-employed: your two most recent CRA notices of assessment.",
    incomeCameraTitle: "Payslip photo",
    incomeCameraAlignHint: "Fit the full payslip inside the page frame",
    employmentType: "Employment status",
    employmentEmployed: "Employed",
    employmentSelfEmployed: "Self-employed",
    employmentOther: "Other",
    employmentNoIncome: "Student (no personal income)",
    employmentGuarantorPays: "Guarantor will pay rent",
    incomeNoIncomeHint:
      "No pay slips or employer references are needed. A guarantor on the application may cover rent.",
    incomeGuarantorPaysHint:
      "No pay slips or employer references are needed. You must add a guarantor on this application who will cover the rent.",
    incomeGuarantorPaysNeedsHousehold:
      "A guarantor must already be on this application before you can choose this option. Ask the primary applicant to add one, then try again.",
    incomeEmploymentTitle: "Employment & income",
    referencesNoteNoIncome:
      "Tell us about your situation. If you have no personal income, a guarantor on the application may be required.",
    guarantorRequiredTitle: "Guarantor required",
    guarantorRequiredPaysHint:
      "Because a guarantor will pay the rent, you must add their contact details below.",
    incomeOptionalSuffix: "(optional)",
    monthlyNetIncome: "Monthly net income (after tax)",
    monthlyNetIncomeCad: "Canadian dollars (CAD)",
    monthlyNetIncomeFromJob: "Monthly net from this job (after tax)",
    additionalIncomeToggle: "I also have another source of income",
    additionalIncomeHint:
      "For example government benefits or another source, in addition to your job. A photo or PDF of proof is required.",
    incomeAdditionalProofRequired:
      "Upload proof of your additional income (photo or PDF) before continuing.",
    incomeAdditionalProofUploadHint:
      "Upload a photo or PDF of proof for this additional income.",
    additionalIncomeKind: "Additional income type",
    additionalIncomeGovernment: "Government benefits",
    additionalIncomeOther: "Other income",
    additionalMonthlyNetIncome: "Additional monthly net income (after tax)",
    incomePaySlip: "Pay slip (last 6 months)",
    incomePaySlip1: "Pay slip 1 (most recent)",
    incomePaySlip2: "Pay slip 2",
    incomePaySlip3: "Pay slip 3",
    incomeNoa: "CRA notice of assessment",
    incomeNoa1: "CRA notice of assessment (most recent year)",
    incomeNoa2: "CRA notice of assessment (previous year)",
    incomeProof: "Proof of income",
    incomeProofAdditional: "Proof of additional income",
    incomeUploadComplete: "Income document saved.",
    incomeUploadRequired: "Please upload your proof of income before continuing.",
    incomeReferencesHeading: "Employer reference",
    otherInfo: "Additional information",
    referralSource:
      "How did you learn about Montreal Living and this apartment?",
    facebookUrl: "Facebook profile (optional)",
    linkedinUrl: "LinkedIn profile (optional)",
    review: "Review and submit",
    yourSelection: "Your selection",
    reviewNote:
      "We may call your landlord and employer for references. A confirmation email will be sent to you.",
    building: "Building",
    unit: "Apartment",
    rent: "Rent",
    available: "Available",
    perMonth: "/mo",
    continue: "Continue",
    previousStep: "Previous step",
    back: "Back",
    submit: "Submit application",
    successTitle: "Application submitted",
    successBody:
      "Thank you. A confirmation email has been sent to you. We will contact you about next steps.",
    successEditHint:
      "Need to correct something? Use the link in your confirmation email to edit and resubmit, until our team starts reviewing your application.",
    editApplicationTitle: "Edit my application",
    editApplicationIntro:
      "You can change your answers and documents, then submit again. Your application goes on hold until you resubmit it, so please finish all the steps.",
    editApplicationInProgress:
      "You started editing this application but have not resubmitted it yet. Continue and submit it so our team can review it.",
    editApplicationProcessing:
      "We are still processing your application. Please try again in a few minutes.",
    editApplicationClosed:
      "Our team has started reviewing this application, so it can no longer be edited online. Please contact us if something needs to be corrected.",
    editApplicationInvalid: "This link is invalid or has expired.",
    editApplicationButton: "Edit my application",
    editApplicationCheckAgain: "Check again",
    editApplicationBanner:
      "You are editing a submitted application. Go through to the last step and submit again to send your changes.",
    applicationId: "Reference",
    uploadDocumentsTitle: "Upload your ID",
    uploadDocumentsHint:
      "Take a clear photo of your ID. You can retake or remove a photo before continuing.",
    idDocumentType: "ID document type",
    idPassport: "Passport",
    idMedicare: "Canadian health insurance card",
    idDriverLicence: "Canadian driver's licence",
    idDriverLicenceHint:
      "Provincial driver's licence issued in Canada (e.g. Quebec SAAQ). Foreign licences are not accepted here — use passport instead.",
    idDriverLicenceFront: "Front of Canadian licence",
    idDriverLicenceBack: "Back of Canadian licence",
    idPrCard: "Permanent resident card",
    idRefugeeClaimant: "Refugee protection claimant document",
    idOther: "Other government photo ID",
    idOtherHint:
      "Any government ID with your photo (not a bill or bank statement).",
    uploadChooseFile: "Choose file",
    uploadReplaceFile: "Replace file",
    uploadRemoveFile: "Remove",
    uploadSuccess: "File uploaded successfully.",
    uploadSaved: "Uploaded",
    uploadFailed: "Upload failed. Please try again.",
    uploadedFiles: "Files on file",
    idUploadComplete: "Both sides of your licence are saved.",
    idUploadRequired: "Please upload your ID before submitting.",
    idUploadLaterHint:
      "Don't have your ID with you? Continue for now — come back on this phone/browser to take a photo before you submit.",
    idUploadCameraHint:
      "You can take a photo of your ID or browse for an image/PDF. Photos are compressed before upload.",
    idUploadImageOnly: "Please upload a photo or PDF of your ID.",
    idTakePhoto: "Take photo",
    idRetakePhoto: "Retake photo",
    idBrowseFile: "Browse files",
    idCameraTitle: "ID photo",
    idCameraAlignHint: "Fit your ID inside the frame",
    idCameraStarting: "Starting camera…",
    idCameraCapture: "Capture",
    idCameraCancel: "Cancel",
    idCameraRetake: "Retake",
    idCameraUsePhoto: "Use this photo",
    idCameraPermissionDenied:
      "Camera access was blocked. You can still take a photo with your device camera.",
    idCameraUseDevice: "Use device camera",
    idCameraCaptureFailed: "Could not capture photo. Try again.",
    selfieCameraTitle: "Selfie",
    selfieCameraAlignHint: "Center your face in the frame",
    idBlurryWarning:
      "This photo looks blurry. You can still continue, but a clearer photo helps verification.",
    draftRestoredBanner:
      "We restored your saved draft on this device. You can continue where you left off.",
    draftStartOver: "Start over",
    cancel: "Cancel",
    loading: "Loading…",
    error: "Something went wrong. Please try again.",
    langToggle: "Français",
    consentTitle: "Consent and signature",
    consentBody:
      "By signing, I confirm that the information on this application is true and complete. I authorize Montreal Living to collect and use it to assess my application, to contact my landlords, employer and references, and to run a credit history search about me.",
    consentSignLabel: "Your signature",
    consentSign: "Sign",
    consentClear: "Clear",
    consentSigned: "Signed. You can submit your application.",
    consentEmpty: "Please draw your signature before continuing.",
    consentError: "Could not save your signature. Please try again.",
    consentRequiredToSubmit: "Sign above to enable submission.",
    creditSignPageTitle: "Credit consent signature",
    creditSignIntro:
      "Your building concierge asked you to sign credit-check consent for your Montreal Living application.",
    creditSignPlace: "{name} · {place}",
    creditSignClosed:
      "This application is closed. Signing is no longer available.",
    creditSignUnavailable:
      "This signature link is no longer available. Ask your concierge for a new one if needed.",
    creditSignInvalid: "This link is invalid or expired.",
    creditSignDone:
      "Thank you — your signature was saved. Our team can continue reviewing your application.",
    addressManualHint: "Enter your address outside Canada.",
    addressPickHint: "Start typing, then pick an address from the list.",
    addressStreetNumberHint:
      "Include your street number when searching (e.g. 123 Rue Coursol), then pick from the list.",
    addressSuggestionsUnavailable:
      "Address suggestions are temporarily unavailable. Try again in a moment.",
    uploadStayOnTab: "Uploading… please stay on this page.",
    uploadQualityBlurry:
      "This file looks blurry. You can continue, but a clearer upload helps verification.",
    uploadQualityLowResolution:
      "Image resolution looks low. Move closer or use better lighting.",
    uploadQualityUnlikelyAspect:
      "This photo may not show a full ID card. Try fitting the whole card in frame.",
    uploadQualityNotImage: "ID uploads must be a photo (JPEG, PNG, WebP, or HEIC).",
    uploadQualityNotPayslip:
      "This doesn't look like a payslip. Please upload a pay stub (use proof of income for bank statements).",
    uploadQualityIncomeSelfie:
      "This looks like a selfie, not a payslip or proof of income. Please upload a pay stub or income document.",
    uploadQualityNoTextLayer:
      "This PDF has little readable text. Export or photograph the payslip instead.",
    uploadQualityNoaLowText:
      "This notice of assessment has little readable text. Try a clearer scan or photo.",
    uploadQualityRetryFlagged:
      "Still flagged after reupload — the building admin will review this file.",
    uploadQualityGeneric:
      "Please review this upload. You can continue, but a clearer file helps.",
    addressNotInCanada: "My current address is not in Canada",
    addressApartment: "Apartment / unit # (if applicable)",
    addressApartmentHint:
      "If you live in an apartment or condo, enter the unit number. Leave blank for a house.",
    validationMoveInTooSoon: "Move-in date must be tomorrow or later.",
    validationMoveInBeforeAvailable:
      "Move-in date cannot be before the unit is available.",
    moveInHintImmediate:
      "Available immediately. Earliest move-in date is tomorrow.",
    moveInHintAvailableFrom:
      "Available from {date}. Move-in cannot be earlier than that date.",
    validationInvalidEmail: "Please enter a valid email address.",
    validationDuplicateEmail: "Each person must have a different email address.",
    validationLandlordHrSamePhone:
      "Landlord and employer phone numbers must be different.",
    validationInvalidPhone: "Please enter a valid phone number (Canada or international, e.g. +1…).",
    validationAddressDateRequired: "Please enter the dates you lived at this address.",
    validationInvalidAddressDateRange: "The end date must be on or after the start date.",
    validationAddressDateInFuture: "Address dates cannot be in the future.",
    validationAddressDatesChain:
      "Your previous address must end on or before you started living at your current address.",
    validationPickGoogleAddress:
      "Pick an address from the suggestions (do not type the full address by hand). Put the apartment in its own field.",
    validationAddressMissingStreetNumber:
      "Pick a full street address that includes a street number (not just the street name).",
    validationDateOfBirthInvalid: "Please enter a valid date of birth.",
    validationDateOfBirthUnderage: "Applicants must be at least 18 years old.",
    dateOfBirthHint: "You must be at least 18 years old.",
    validationGuarantorRequiredAbroad:
      "Because your address is outside Canada, a Quebec guarantor is recommended (not required). You can still submit without one for review.",
    guarantorQcAddressRecommended:
      "A Quebec address is recommended for guarantors (easier to enforce), but you can still submit if your guarantor lives elsewhere.",
    guarantorQcAddressNudge:
      "This address is outside Quebec. You can still submit — our team will review whether the guarantor is acceptable.",
    guarantorVisitQuestion:
      "Did you visit the apartment and/or meet the building administrator?",
    guarantorVisitYes: "Yes",
    guarantorVisitNo: "No",
    guarantorVisitHint:
      "If you have not visited or met anyone, take a selfie so we can match it to your ID.",
    guarantorVisitRequired: "Please answer whether you visited or met the administrator.",
    guarantorSelfieRequired: "A selfie is required when you have not visited or met anyone.",
    guarantorSelfieIntro:
      "Take a clear selfie. We compare it to the ID you uploaded. This photo is used only to verify your identity.",
    guarantorSelfieTake: "Take selfie",
    guarantorSelfieChoose: "Choose from gallery",
    guarantorSelfieSending: "Sending…",
    guarantorSelfieSaved: "Selfie saved.",
    guarantorSelfieNeedId: "Upload your ID first, then take the selfie.",
    guarantorSelfieCheckFailed:
      "We could not check whether a selfie is already saved. Retry, or take the selfie again.",
    guarantorSelfieRetry: "Check again",
    guarantorSelfieChecking: "Checking…",
    validationGuarantorAddressQuebec:
      "A Quebec guarantor address is recommended (not required). You can still submit for review.",
    inviteTitleRoommate: "Co-tenant application",
    inviteTitleGuarantor: "Guarantor section",
    inviteSubtitle:
      "{primary} applied for {building}, unit {unit}. Complete your section below.",
    inviteExpired: "This invite link is invalid or has expired.",
    inviteAlreadySubmitted: "You have already submitted this section.",
    inviteSuccessTitle: "Section submitted",
    inviteSuccessBody:
      "Thank you. A confirmation email has been sent to you.",
    addGuarantorTitle: "Add a guarantor",
    addGuarantorSubtitle:
      "Application #{id} · {building}, unit {unit} — only this step is open.",
    addGuarantorIntro:
      "Credit could not be approved as-is. Add a guarantor below on this same application — do not start a new application from the listings page. You cannot change the rest of this file here; only the guarantor contact. They will get an email to complete their section.",
    addGuarantorDoNotRestart:
      "Important: do not open /apply or start a new application. This link updates application #{id} only.",
    addGuarantorSubmit: "Send the guarantor invite",
    addGuarantorSubmitting: "Sending…",
    addGuarantorSuccessTitle: "Guarantor invite sent",
    addGuarantorSuccessBody:
      "Done. Your guarantor was invited on this same application. Nothing else on the file was changed.",
    addGuarantorAlready: "A guarantor is already on this application.",
    addGuarantorExpired: "This link is invalid or has expired.",
    addGuarantorNoGuarantor:
      "If you do not have a guarantor, contact the janitor to explore other possibilities.",
    validationInviteEmailMismatch:
      "Email must match the address that received the invitation.",
    fieldRequired: "This field is required.",
    listingsTitle: "Apartments for rent",
    listingsSubtitle:
      "Browse available Montreal Living units and start an application.",
    listingsApply: "Apply",
    listingsShare: "Share",
    listingsShared: "Link copied",
    listingsShareFailed: "Copy this link",
    listingsPrevPhoto: "Previous photo",
    listingsNextPhoto: "Next photo",
    listingsAllBuildings: "All buildings",
    listingsEmpty: "No apartments are available right now. Please check back soon.",
    listingsEmptyFiltered: "No apartments match these filters.",
    listingsFeaturedMissing: "That listing is no longer available.",
    listingsBedrooms: "Bedrooms",
    listingsBedroomsAny: "Any",
    listingsStudio: "Studio",
    listingsBedrooms3Plus: "3+",
    listingsSort: "Sort",
    listingsSortDefault: "Default",
    listingsSortRentAsc: "Price: low to high",
    listingsSortRentDesc: "Price: high to low",
    listingsClearFilters: "Clear filters",
    listingsAmenities: "Amenities",
    listingsFilters: "Filters",
    listingsViewAreas: "Areas",
    listingsViewListings: "Listings",
    listingsViewMap: "Map",
    listingsAllAreas: "All areas",
    listingsAvailableCountOne: "1 available",
    listingsAvailableCount: "{count} available",
    listingsMapUnavailable: "The map is unavailable right now.",
    listingsMapEmpty: "None of these buildings have a map location yet.",
    listingsAreaNotFound: "That area is not available.",
    listingsPhotoCredit: "Photo",
  },
  fr: {
    title: "Demande de location",
    subtitle:
      "Veuillez s'il vous plaît choisir l'immeuble et le numéro d'appartement pour lequel vous appliquez et remplissez les champs requis.",
    subtitleFromListing: "Remplissez les champs requis.",
    stepBuilding: "Immeuble",
    stepUnit: "Logement",
    stepContact: "Coordonnées",
    stepDocuments: "Documents",
    stepPersonal: "Personnel",
    stepAddresses: "Adresse",
    stepHousing: "Logement",
    stepReferences: "Revenu",
    stepOther: "Autre",
    stepReview: "Révision",
    noBuildings:
      "Aucun logement disponible pour le moment. Revenez un peu plus tard.",
    selectBuilding: "Choisir un immeuble",
    selectUnit: "Choisir un appartement",
    contactInfo: "Vos coordonnées",
    contactInfoHint:
      "Nous avons seulement besoin de votre nom, courriel et téléphone pour l’instant, afin de vous joindre si vous ne terminez pas.",
    documentsGateTitle: "Pièce d’identité et bulletin de paie",
    documentsGateHint:
      "Téléversez une vraie photo de votre pièce d’identité et un bulletin de paie récent. Vous ne pourrez pas continuer tant que les deux ne sont pas acceptés.",
    documentsGateBlocked:
      "Nous n’avons pas pu vérifier votre pièce d’identité ou votre bulletin de paie. Communiquez avec nous si vous avez des difficultés.",
    documentsGateContactUs: "Nous joindre",
    earlyPayslipHint:
      "Téléversez une photo claire ou un PDF d’un bulletin de paie récent. Un relevé bancaire ne suffit pas à cette étape.",
    personalInfo: "Renseignements personnels",
    personalDetailsHint: "Date de naissance et profils sociaux facultatifs.",
    givenName: "Prénom",
    familyName: "Nom de famille",
    dateOfBirth: "Date de naissance",
    email: "Courriel",
    phone: "Téléphone",
    addresses: "Historique d'adresses",
    currentAddress: "Adresse actuelle",
    previousAddress: "Adresse précédente (facultatif)",
    housing: "Détails du logement",
    leaseInName: "Le bail est-il à votre nom?",
    leaseInNameHint:
      "Cela nous aide à joindre le bon locateur pour votre référence.",
    housingStatus: "Situation de logement actuelle",
    housingRenting: "Je suis locataire",
    housingOwnHome: "Je suis propriétaire",
    housingOwnHomeHint:
      "Vous pouvez omettre les renseignements sur le locateur et le bail si vous êtes propriétaire de votre domicile actuel.",
    addressLivedHere: "Habité ici",
    addressLivedFrom: "Du",
    addressLivedTo: "Au",
    stillAtCurrentAddress: "J'habite encore à cette adresse",
    yes: "Oui",
    no: "Non",
    moveInDate: "Date d'emménagement souhaitée",
    rentingWithOthers: "Louez-vous avec une autre personne?",
    coTenantNames:
      "Nom(s) du colocataire — même orthographe que sur sa demande",
    roommateName: "Nom du colocataire",
    roommateEmail: "Courriel du colocataire",
    addRoommate: "Ajouter un colocataire",
    removeRoommate: "Retirer",
    guarantorOptional: "Garant (facultatif)",
    guarantorRecommendedTitle: "Garant recommandé (Québec)",
    guarantorName: "Nom du garant",
    guarantorPhone: "Téléphone du garant",
    includeGuarantor: "Ajouter un garant",
    references: "Revenu",
    landlordPhone: "Téléphone du locateur actuel",
    landlordName: "Nom du locateur actuel",
    previousLandlordPhone: "Téléphone du locateur précédent",
    previousLandlordName: "Nom du locateur précédent",
    previousLandlordMissingTitle:
      "Aucun contact de locateur précédent : oublié, ou aucun à indiquer ?",
    previousLandlordMissingBody:
      "Revenez pour saisir un nom et un téléphone, ou continuez si vous n'en avez pas.",
    previousLandlordGoBack: "Revenir et le saisir",
    previousLandlordContinueNone: "Continuer sans contact de locateur précédent",
    previousLandlordNoneNoted: "Aucun contact de locateur précédent fourni",
    hrPhone: "Téléphone du contact RH",
    hrName: "Nom du contact RH",
    employerName: "Employeur (nom de l'entreprise)",
    referencesNote:
      "Indiquez votre situation d'emploi et téléversez une preuve de revenu. Nous pourrions aussi appeler les références ci-dessous.",
    incomeDocumentsTitle: "Preuve de revenu",
    incomeDocumentsHint:
      "Photographiez la page entière (cadre A4) ou téléversez un PDF. Salarié : votre talon de paie le plus récent (jusqu'à deux autres facultatifs), plus une preuve facultative de revenu additionnel. Travailleur autonome : vos deux avis de cotisation de l'ARC les plus récents.",
    incomeCameraTitle: "Photo du talon de paie",
    incomeCameraAlignHint: "Placez le talon de paie entier dans le cadre",
    employmentType: "Statut d'emploi",
    employmentEmployed: "Salarié",
    employmentSelfEmployed: "Travailleur autonome",
    employmentOther: "Autre",
    employmentNoIncome: "Étudiant(e) (sans revenu personnel)",
    employmentGuarantorPays: "Le garant paiera le loyer",
    incomeNoIncomeHint:
      "Aucun talon de paie ni référence d'employeur requis. Un garant sur la demande peut couvrir le loyer.",
    incomeGuarantorPaysHint:
      "Aucun talon de paie ni référence d'employeur requis. Vous devez ajouter un garant sur cette demande qui couvrira le loyer.",
    incomeGuarantorPaysNeedsHousehold:
      "Un garant doit déjà être sur cette demande avant de choisir cette option. Demandez au demandeur principal d'en ajouter un, puis réessayez.",
    incomeEmploymentTitle: "Emploi et revenu",
    referencesNoteNoIncome:
      "Indiquez votre situation. Sans revenu personnel, un garant sur la demande peut être requis.",
    guarantorRequiredTitle: "Garant requis",
    guarantorRequiredPaysHint:
      "Parce qu'un garant paiera le loyer, vous devez indiquer ses coordonnées ci-dessous.",
    incomeOptionalSuffix: "(facultatif)",
    monthlyNetIncome: "Revenu net mensuel (après impôts)",
    monthlyNetIncomeCad: "Dollars canadiens (CAD)",
    monthlyNetIncomeFromJob: "Revenu net mensuel de cet emploi (après impôts)",
    additionalIncomeToggle: "J'ai aussi une autre source de revenu",
    additionalIncomeHint:
      "Par exemple des prestations gouvernementales ou une autre source, en plus de votre emploi. Une photo ou un PDF de preuve est requis.",
    incomeAdditionalProofRequired:
      "Téléversez une preuve de votre revenu additionnel (photo ou PDF) avant de continuer.",
    incomeAdditionalProofUploadHint:
      "Téléversez une photo ou un PDF de preuve pour ce revenu additionnel.",
    additionalIncomeKind: "Type de revenu additionnel",
    additionalIncomeGovernment: "Prestations gouvernementales",
    additionalIncomeOther: "Autre revenu",
    additionalMonthlyNetIncome: "Revenu net mensuel additionnel (après impôts)",
    incomePaySlip: "Fiche de paie (6 derniers mois)",
    incomePaySlip1: "Talon de paie 1 (le plus récent)",
    incomePaySlip2: "Talon de paie 2",
    incomePaySlip3: "Talon de paie 3",
    incomeNoa: "Avis de cotisation de l'ARC",
    incomeNoa1: "Avis de cotisation de l'ARC (année la plus récente)",
    incomeNoa2: "Avis de cotisation de l'ARC (année précédente)",
    incomeProof: "Preuve de revenu",
    incomeProofAdditional: "Preuve de revenu additionnel",
    incomeUploadComplete: "Document de revenu enregistré.",
    incomeUploadRequired: "Veuillez téléverser votre preuve de revenu avant de continuer.",
    incomeReferencesHeading: "Référence employeur",
    otherInfo: "Informations supplémentaires",
    referralSource:
      "Comment avez-vous entendu parler de Montreal Living et de cet appartement?",
    facebookUrl: "Profil Facebook (facultatif)",
    linkedinUrl: "Profil LinkedIn (facultatif)",
    review: "Révision et soumission",
    yourSelection: "Votre sélection",
    reviewNote:
      "Nous pourrions appeler votre locateur et votre employeur. Un courriel de confirmation vous sera envoyé.",
    building: "Immeuble",
    unit: "Appartement",
    rent: "Loyer",
    available: "Disponible",
    perMonth: "/mois",
    continue: "Continuer",
    previousStep: "Étape précédente",
    back: "Retour",
    submit: "Soumettre la demande",
    successTitle: "Demande soumise",
    successBody:
      "Merci. Un courriel de confirmation vous a été envoyé. Nous vous contacterons pour la suite.",
    successEditHint:
      "Une correction à apporter? Utilisez le lien dans votre courriel de confirmation pour modifier votre demande et la soumettre de nouveau, tant que notre équipe n'a pas commencé à l'examiner.",
    editApplicationTitle: "Modifier ma demande",
    editApplicationIntro:
      "Vous pouvez modifier vos réponses et vos documents, puis soumettre de nouveau. Votre demande est mise en attente jusqu'à ce que vous la soumettiez de nouveau; veuillez donc compléter toutes les étapes.",
    editApplicationInProgress:
      "Vous avez commencé à modifier cette demande, mais ne l'avez pas encore soumise de nouveau. Continuez et soumettez-la pour que notre équipe puisse l'examiner.",
    editApplicationProcessing:
      "Votre demande est encore en cours de traitement. Veuillez réessayer dans quelques minutes.",
    editApplicationClosed:
      "Notre équipe a commencé à examiner cette demande; elle ne peut donc plus être modifiée en ligne. Veuillez nous contacter si une correction est nécessaire.",
    editApplicationInvalid: "Ce lien est invalide ou expiré.",
    editApplicationButton: "Modifier ma demande",
    editApplicationCheckAgain: "Vérifier de nouveau",
    editApplicationBanner:
      "Vous modifiez une demande déjà soumise. Allez jusqu'à la dernière étape et soumettez de nouveau pour envoyer vos changements.",
    applicationId: "Référence",
    uploadDocumentsTitle: "Téléverser votre pièce d'identité",
    uploadDocumentsHint:
      "Prenez une photo lisible de votre pièce d'identité. Vous pouvez reprendre ou retirer une photo avant de continuer.",
    idDocumentType: "Type de pièce d'identité",
    idPassport: "Passeport",
    idMedicare: "Carte d'assurance-maladie canadienne",
    idDriverLicence: "Permis de conduire canadien",
    idDriverLicenceHint:
      "Permis de conduire provincial délivré au Canada (p. ex. permis SAAQ du Québec). Les permis étrangers ne sont pas acceptés ici — choisissez passeport.",
    idDriverLicenceFront: "Recto du permis canadien",
    idDriverLicenceBack: "Verso du permis canadien",
    idPrCard: "Carte de résident permanent",
    idRefugeeClaimant: "Document de demandeur d'asile",
    idOther: "Autre pièce d'identité gouvernementale avec photo",
    idOtherHint:
      "Toute pièce d'identité officielle avec photo (pas une facture ni un relevé).",
    uploadChooseFile: "Choisir un fichier",
    uploadReplaceFile: "Remplacer le fichier",
    uploadRemoveFile: "Retirer",
    uploadSuccess: "Fichier téléversé avec succès.",
    uploadSaved: "Téléversé",
    uploadFailed: "Échec du téléversement. Veuillez réessayer.",
    uploadedFiles: "Fichiers enregistrés",
    idUploadComplete: "Les deux côtés de votre permis sont enregistrés.",
    idUploadRequired:
      "Veuillez téléverser votre pièce d'identité avant d'envoyer la demande.",
    idUploadLaterHint:
      "Pas de pièce d'identité sous la main? Continuez — revenez sur ce téléphone/navigateur pour prendre une photo avant d'envoyer.",
    idUploadCameraHint:
      "Vous pouvez photographier votre pièce d'identité ou parcourir une image ou un PDF. Les photos sont compressées avant l'envoi.",
    idUploadImageOnly:
      "Veuillez téléverser une photo ou un PDF de votre pièce d'identité.",
    idTakePhoto: "Prendre une photo",
    idRetakePhoto: "Reprendre la photo",
    idBrowseFile: "Parcourir les fichiers",
    idCameraTitle: "Photo d'identité",
    idCameraAlignHint: "Placez votre pièce d'identité dans le cadre",
    idCameraStarting: "Démarrage de la caméra…",
    idCameraCapture: "Prendre",
    idCameraCancel: "Annuler",
    idCameraRetake: "Reprendre",
    idCameraUsePhoto: "Utiliser cette photo",
    idCameraPermissionDenied:
      "L'accès à la caméra a été refusé. Vous pouvez quand même prendre une photo avec l'appareil.",
    idCameraUseDevice: "Utiliser la caméra de l'appareil",
    idCameraCaptureFailed: "Impossible de capturer la photo. Réessayez.",
    selfieCameraTitle: "Selfie",
    selfieCameraAlignHint: "Placez votre visage au centre du cadre",
    idBlurryWarning:
      "Cette photo semble floue. Vous pouvez continuer, mais une photo plus nette facilite la vérification.",
    draftRestoredBanner:
      "Nous avons restauré votre brouillon enregistré sur cet appareil. Vous pouvez reprendre où vous étiez.",
    draftStartOver: "Recommencer",
    cancel: "Annuler",
    loading: "Chargement…",
    error: "Une erreur s'est produite. Veuillez réessayer.",
    langToggle: "English",
    consentTitle: "Consentement et signature",
    consentBody:
      "En signant, je confirme que les renseignements de cette demande sont véridiques et complets. J'autorise Montreal Living à les utiliser pour évaluer ma demande, à communiquer avec mes propriétaires, mon employeur et mes références, et à effectuer une recherche d'antécédents de crédit.",
    consentSignLabel: "Votre signature",
    consentSign: "Signer",
    consentClear: "Effacer",
    consentSigned: "Signé. Vous pouvez soumettre votre demande.",
    consentEmpty: "Veuillez dessiner votre signature avant de continuer.",
    consentError: "Impossible d'enregistrer la signature. Veuillez réessayer.",
    consentRequiredToSubmit: "Signez ci-dessus pour activer la soumission.",
    creditSignPageTitle: "Signature du consentement crédit",
    creditSignIntro:
      "Le concierge de l'immeuble vous demande de signer le consentement pour la vérification de crédit de votre demande Montreal Living.",
    creditSignPlace: "{name} · {place}",
    creditSignClosed:
      "Cette demande est fermée. La signature n'est plus disponible.",
    creditSignUnavailable:
      "Ce lien de signature n'est plus disponible. Demandez un nouveau lien au concierge au besoin.",
    creditSignInvalid: "Ce lien est invalide ou expiré.",
    creditSignDone:
      "Merci — votre signature a été enregistrée. Notre équipe peut poursuivre l'étude de votre demande.",
    addressManualHint: "Entrez votre adresse hors Canada.",
    addressPickHint: "Commencez à taper, puis choisissez une adresse dans la liste.",
    addressStreetNumberHint:
      "Incluez le numéro de rue dans la recherche (ex. 123 Rue Coursol), puis choisissez dans la liste.",
    addressSuggestionsUnavailable:
      "Les suggestions d'adresse sont temporairement indisponibles. Réessayez dans un instant.",
    uploadStayOnTab: "Téléversement en cours… veuillez rester sur cette page.",
    uploadQualityBlurry:
      "Ce fichier semble flou. Vous pouvez continuer, mais un fichier plus net aide la vérification.",
    uploadQualityLowResolution:
      "La résolution de l'image semble faible. Rapprochez-vous ou améliorez l'éclairage.",
    uploadQualityUnlikelyAspect:
      "Cette photo ne montre peut-être pas toute la pièce d'identité. Cadrez la carte au complet.",
    uploadQualityNotImage:
      "Les pièces d'identité doivent être une photo (JPEG, PNG, WebP ou HEIC).",
    uploadQualityNotPayslip:
      "Ceci ne ressemble pas à une fiche de paie. Téléversez un talon de paie (preuve de revenu pour un relevé bancaire).",
    uploadQualityIncomeSelfie:
      "Ceci ressemble à un selfie, pas à une fiche de paie ou une preuve de revenu. Téléversez un talon de paie ou un document de revenu.",
    uploadQualityNoTextLayer:
      "Ce PDF contient peu de texte lisible. Exportez ou photographiez la fiche de paie.",
    uploadQualityNoaLowText:
      "Cet avis de cotisation contient peu de texte lisible. Essayez une numérisation ou photo plus nette.",
    uploadQualityRetryFlagged:
      "Toujours signalé après un nouveau téléversement — l'administrateur de l'immeuble examinera ce fichier.",
    uploadQualityGeneric:
      "Veuillez vérifier ce fichier. Vous pouvez continuer, mais un fichier plus net aide.",
    addressNotInCanada: "Mon adresse actuelle n'est pas au Canada",
    addressApartment: "Appartement / no d'unité (si applicable)",
    addressApartmentHint:
      "Si vous habitez un appartement ou un condo, inscrivez le numéro d'unité. Laissez vide pour une maison.",
    validationMoveInTooSoon:
      "La date d'emménagement doit être demain ou plus tard.",
    validationMoveInBeforeAvailable:
      "La date d'emménagement ne peut pas précéder la disponibilité du logement.",
    moveInHintImmediate:
      "Disponible immédiatement. La première date d'emménagement possible est demain.",
    moveInHintAvailableFrom:
      "Disponible à partir du {date}. L'emménagement ne peut pas être plus tôt.",
    validationInvalidEmail: "Veuillez entrer une adresse courriel valide.",
    validationDuplicateEmail:
      "Chaque personne doit avoir une adresse courriel différente.",
    validationLandlordHrSamePhone:
      "Les numéros du locateur et de l'employeur doivent être différents.",
    validationInvalidPhone:
      "Veuillez entrer un numéro de téléphone valide (Canada ou international, ex. +1…).",
    validationAddressDateRequired:
      "Veuillez indiquer les dates auxquelles vous avez habité à cette adresse.",
    validationInvalidAddressDateRange:
      "La date de fin doit être égale ou postérieure à la date de début.",
    validationAddressDateInFuture:
      "Les dates d'adresse ne peuvent pas être dans le futur.",
    validationAddressDatesChain:
      "Votre adresse précédente doit se terminer au plus tard à la date de début de votre adresse actuelle.",
    validationPickGoogleAddress:
      "Choisissez une adresse dans les suggestions (ne tapez pas l'adresse au complet à la main). Indiquez l'appartement dans son propre champ.",
    validationAddressMissingStreetNumber:
      "Choisissez une adresse complète avec un numéro de rue (pas seulement le nom de la rue).",
    validationDateOfBirthInvalid: "Veuillez entrer une date de naissance valide.",
    validationDateOfBirthUnderage: "Les demandeurs doivent avoir au moins 18 ans.",
    dateOfBirthHint: "Vous devez avoir au moins 18 ans.",
    validationGuarantorRequiredAbroad:
      "Comme votre adresse est hors du Canada, un garant au Québec est recommandé (pas obligatoire). Vous pouvez quand même envoyer la demande pour révision.",
    guarantorQcAddressRecommended:
      "Une adresse au Québec est recommandée pour les garants (poursuites plus simples), mais vous pouvez soumettre si le garant habite ailleurs.",
    guarantorQcAddressNudge:
      "Cette adresse est hors du Québec. Vous pouvez quand même soumettre — notre équipe évaluera si le garant est acceptable.",
    guarantorVisitQuestion:
      "Avez-vous visité le logement et/ou rencontré l'administrateur de l'immeuble?",
    guarantorVisitYes: "Oui",
    guarantorVisitNo: "Non",
    guarantorVisitHint:
      "Si vous n'avez pas visité ni rencontré personne, prenez un selfie pour le comparer à votre pièce d'identité.",
    guarantorVisitRequired:
      "Indiquez si vous avez visité le logement ou rencontré l'administrateur.",
    guarantorSelfieRequired:
      "Un selfie est requis si vous n'avez pas visité ni rencontré personne.",
    guarantorSelfieIntro:
      "Prenez un selfie clair. Nous le comparons à la pièce d'identité téléversée. Cette photo sert uniquement à vérifier votre identité.",
    guarantorSelfieTake: "Prendre un selfie",
    guarantorSelfieChoose: "Choisir dans la galerie",
    guarantorSelfieSending: "Envoi…",
    guarantorSelfieSaved: "Selfie enregistré.",
    guarantorSelfieNeedId: "Téléversez d'abord votre pièce d'identité, puis prenez le selfie.",
    guarantorSelfieCheckFailed:
      "Impossible de vérifier si un selfie est déjà enregistré. Réessayez, ou prenez-le à nouveau.",
    guarantorSelfieRetry: "Vérifier à nouveau",
    guarantorSelfieChecking: "Vérification…",
    validationGuarantorAddressQuebec:
      "Une adresse de garant au Québec est recommandée (pas obligatoire). Vous pouvez soumettre pour révision.",
    inviteTitleRoommate: "Demande de colocation",
    inviteTitleGuarantor: "Section garant",
    inviteSubtitle:
      "{primary} a fait une demande pour {building}, logement {unit}. Complétez votre section ci-dessous.",
    inviteExpired: "Ce lien d'invitation est invalide ou expiré.",
    inviteAlreadySubmitted: "Vous avez déjà soumis cette section.",
    inviteSuccessTitle: "Section soumise",
    inviteSuccessBody:
      "Merci. Un courriel de confirmation vous a été envoyé.",
    addGuarantorTitle: "Ajouter un garant",
    addGuarantorSubtitle:
      "Demande #{id} · {building}, logement {unit} — seule cette étape est ouverte.",
    addGuarantorIntro:
      "Le crédit n'a pas pu être approuvé en l'état. Ajoutez un garant ci-dessous sur cette même demande — ne recommencez pas une nouvelle demande depuis les annonces. Vous ne pouvez pas modifier le reste du dossier ici; seulement le contact du garant. Il recevra un courriel pour compléter sa section.",
    addGuarantorDoNotRestart:
      "Important : n’ouvrez pas /apply et ne démarrez pas une nouvelle demande. Ce lien met à jour uniquement la demande #{id}.",
    addGuarantorSubmit: "Envoyer l'invitation au garant",
    addGuarantorSubmitting: "Envoi…",
    addGuarantorSuccessTitle: "Invitation envoyée au garant",
    addGuarantorSuccessBody:
      "C'est fait. Votre garant a été invité sur cette même demande. Rien d'autre n'a été modifié au dossier.",
    addGuarantorAlready: "Un garant est déjà sur cette demande.",
    addGuarantorExpired: "Ce lien est invalide ou expiré.",
    addGuarantorNoGuarantor:
      "Si vous n'avez pas de garant, communiquez avec le concierge pour voir les autres options.",
    validationInviteEmailMismatch:
      "Le courriel doit correspondre à celui qui a reçu l'invitation.",
    fieldRequired: "Ce champ est obligatoire.",
    listingsTitle: "Logements à louer",
    listingsSubtitle:
      "Parcourez les appartements disponibles chez Montreal Living et commencez une demande.",
    listingsApply: "Postuler",
    listingsShare: "Partager",
    listingsShared: "Lien copié",
    listingsShareFailed: "Copiez ce lien",
    listingsPrevPhoto: "Photo précédente",
    listingsNextPhoto: "Photo suivante",
    listingsAllBuildings: "Tous les immeubles",
    listingsEmpty: "Aucun logement disponible pour le moment. Revenez un peu plus tard.",
    listingsEmptyFiltered: "Aucun logement ne correspond à ces filtres.",
    listingsFeaturedMissing: "Cette annonce n’est plus disponible.",
    listingsBedrooms: "Chambres",
    listingsBedroomsAny: "Tous",
    listingsStudio: "Studio",
    listingsBedrooms3Plus: "3+",
    listingsSort: "Trier",
    listingsSortDefault: "Par défaut",
    listingsSortRentAsc: "Prix croissant",
    listingsSortRentDesc: "Prix décroissant",
    listingsClearFilters: "Effacer les filtres",
    listingsAmenities: "Commodités",
    listingsFilters: "Filtres",
    listingsViewAreas: "Secteurs",
    listingsViewListings: "Logements",
    listingsViewMap: "Carte",
    listingsAllAreas: "Tous les secteurs",
    listingsAvailableCountOne: "1 disponible",
    listingsAvailableCount: "{count} disponibles",
    listingsMapUnavailable: "La carte est indisponible pour le moment.",
    listingsMapEmpty: "Aucun de ces immeubles n'a encore de position sur la carte.",
    listingsAreaNotFound: "Ce secteur n'est pas disponible.",
    listingsPhotoCredit: "Photo",
  },
} as const;

export type MessageKey = keyof (typeof messages)["en"];

export function detectLocale(): Locale {
  if (typeof navigator === "undefined") return "fr";
  const lang = navigator.language.toLowerCase();
  if (lang.startsWith("en")) return "en";
  if (lang.startsWith("fr")) return "fr";
  return "fr";
}

export function t(locale: Locale, key: MessageKey): string {
  return messages[locale][key];
}
