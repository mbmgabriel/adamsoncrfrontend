import React, { useContext, useEffect, useState } from "react";
import { Button, Form } from "react-bootstrap";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import {
  FiArrowLeft,
  FiArrowRight,
  FiAlertCircle,
  FiCheck,
  FiChevronDown,
  FiFileText,
  FiExternalLink,
  FiEdit3,
  FiPlus,
  FiSave,
  FiSend,
  FiTrash2,
  FiUploadCloud,
  FiUser,
  FiX,
} from "react-icons/fi";
import FormCard from "../../../components/Card/FormCard";
import TextInputCustom from "../../../components/Input/TextInputCustom";
import ResearchApplicationAPI from "../../../api/ResearchApplicationAPI";
import TransparentLoader from "../../../components/Loader/TransparentLoader";
import { useHistory } from "react-router-dom";
import Auth from "../../../api/Auth";
import { UserContext } from "../../../context/UserContext";
import { toast } from "react-toastify";
import { formatDisplayName } from "../../../utils/formatName";
import { BASE_URL } from "../../../constants/url";
import { getLatestDocument, getDocumentUrl, getDocumentName } from "../../../utils/researchRevision";
import { createLetterOfIntentFile } from "../../../utils/letterOfIntent";
import { createItemizedProposalFile, proposalSections } from "../../../utils/itemizedProposal";
import "./research-application.scss";

const RESEARCH_PROPOSAL = "Research Proposal";
const proposalGroups = [
  { title: "Alignment and classification", start: 0, end: 5 },
  { title: "Study overview", start: 5, end: 9 },
  { title: "Framework and methodology", start: 9, end: 11 },
  { title: "Outputs and references", start: 11, end: proposalSections.length },
];
const LETTER_OF_INTENT = "Letter of Intent";

const UPLOADABLE_DOCUMENTS = new Set([
  LETTER_OF_INTENT,
  RESEARCH_PROPOSAL,
  "Researcher/s Curriculum Vitae (CV)",
  "Gantt Chart",
  "Detailed Budget Breakdown",
]);

const DOCUMENT_DESCRIPTIONS = {
  "Letter of Intent":
    "Submit a letter of intent addressed to the CRD Executive Director and endorsed by the College Research Coordinator, Department Chair, and College Dean.",
  "Research Proposal":
    "Include the background of the study, review of related literature, and methodology.",
  "Researcher/s Curriculum Vitae (CV)":
    "Include each researcher's previous research, thesis, or dissertation topic in the curriculum vitae.",
  "Initial Review and Screening":
    "All research applications undergo an initial review and screening before approval.",
  "Ethics Review":
    "Proposals involving human participants must undergo an Ethics Review by the UERC.",
  "Gantt Chart":
    "List activities related to project implementation, excluding proposal preparation.",
  "Detailed Budget Breakdown":
    "Provide a realistic estimate of the project's expected expenses.",
};

const createDefaultValues = () => ({
  title: "",
  category: [],
  purpose_id: 1,
  version_number: "1",
  research_duration: "",
  ethical_considerations: false,
  submitted_by: "",
  submitted_date: "",
  researchers: [{}],
  endorsements: [],
  breakdown: [],
  customBudget: [],
  proposalAnswers: proposalSections.map(() => ""),
});

function SectionHeader({ number, title, description, icon }) {
  return (
    <div className="research-application__section-header">
      <span className="research-application__section-number" aria-hidden="true">
        {icon || number}
      </span>
      <div>
        <h2>{number ? `${number}. ${title}` : title}</h2>
        {description && <p>{description}</p>}
      </div>
    </div>
  );
}

export function ResearcherSection({
  index,
  isMain,
  control,
  errors,
  register,
  setValue,
  departments = [],
  departmentsLoading = false,
  savedAffiliation = null,
  onRemove,
}) {
  const researcherLabel = isMain
    ? "Researcher 1 (Main Author)"
    : `Researcher ${index + 1} (Co-author)`;

  const sameCollege = useWatch({ control, name: "sameCollege" });
  const sameDepartment = useWatch({ control, name: "sameDept" });
  const mainCollege = useWatch({ control, name: "researchers.0.college" });
  const mainDepartment = useWatch({ control, name: "researchers.0.dept" });
  const college = useWatch({ control, name: `researchers.${index}.college` });
  const department = useWatch({ control, name: `researchers.${index}.dept` });
  const colleges = [...new Set(departments.map((item) => item.dept_desc).filter(Boolean))];
  const departmentOptions = [...new Set(departments
    .filter((item) => item.dept_desc === college)
    .map((item) => item.dept_name)
    .filter(Boolean))];
  if (savedAffiliation?.college && !colleges.includes(savedAffiliation.college)) colleges.push(savedAffiliation.college);
  if (college === savedAffiliation?.college && savedAffiliation?.dept && !departmentOptions.includes(savedAffiliation.dept)) departmentOptions.push(savedAffiliation.dept);
  const fieldErrors = errors?.[index] || {};

  useEffect(() => {
    if (!isMain && (sameCollege || sameDepartment)) {
      setValue(`researchers.${index}.college`, mainCollege || "");
      if (!sameDepartment && college !== mainCollege) setValue(`researchers.${index}.dept`, "");
    }
  }, [index, isMain, sameCollege, sameDepartment, mainCollege, college, setValue]);

  useEffect(() => {
    if (!isMain && sameDepartment) {
      setValue(`researchers.${index}.dept`, mainDepartment || "");
    }
  }, [index, isMain, sameDepartment, mainDepartment, setValue]);

  return (
    <section
      className={`researcher-panel ${
        Object.keys(fieldErrors).length ? "researcher-panel--invalid" : ""
      }`}
    >
      <div className="researcher-panel__header">
        <div className="researcher-panel__identity">
          <span className="researcher-panel__avatar" aria-hidden="true">
            <FiUser />
          </span>
          <div>
            <h3>{researcherLabel}</h3>
            {isMain && <p>Primary contact for this application</p>}
          </div>
        </div>

        {onRemove && (
          <Button
            type="button"
            variant="outline-danger"
            size="sm"
            className="researcher-panel__remove"
            aria-label={`Remove co-author (Researcher ${index + 1})`}
            onClick={onRemove}
          >
            <FiTrash2 aria-hidden="true" />
            Remove co-author
          </Button>
        )}
      </div>

      <div className="researcher-panel__body">
        <div className="research-application__field-grid">
          <TextInputCustom
            label="ID Number"
            type="text"
            required
            error={fieldErrors.id_number?.message}
            {...register(`researchers.${index}.id_number`, {
              required: "Enter the researcher's ID number.",
            })}
          />
          <TextInputCustom
            label="First Name"
            type="text"
            required
            error={fieldErrors.first_name?.message}
            {...register(`researchers.${index}.first_name`, {
              required: "Enter the researcher's first name.",
            })}
          />
          <TextInputCustom
            label="Last Name"
            type="text"
            required
            error={fieldErrors.last_name?.message}
            {...register(`researchers.${index}.last_name`, {
              required: "Enter the researcher's last name.",
            })}
          />
          <TextInputCustom
            label="Mobile No."
            type="tel"
            required
            error={fieldErrors.mobile_number?.message}
            {...register(`researchers.${index}.mobile_number`, {
              required: "Enter the researcher's mobile number.",
            })}
          />
          <TextInputCustom
            label="Email"
            type="email"
            required
            error={fieldErrors.email?.message}
            {...register(`researchers.${index}.email`, {
              required: "Enter the researcher's email address.",
              pattern: {
                value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                message: "Enter a valid email address.",
              },
            })}
          />

          <Form.Group className="custom-input">
            <Form.Label className="custom-label">
              <span className="text-danger">*</span> College
            </Form.Label>
            <Form.Select
              className="custom-control"
              disabled={departmentsLoading || (!isMain && (sameCollege || sameDepartment))}
              isInvalid={Boolean(fieldErrors.college)}
              aria-invalid={Boolean(fieldErrors.college)}
              value={college || ""}
              {...register(`researchers.${index}.college`, {
                onChange: () => setValue(`researchers.${index}.dept`, "", { shouldDirty: true }),
                required: "Select the researcher's college.",
                validate: (value) => colleges.includes(value) || "Select a college from the list.",
              })}
            >
              <option value="">{departmentsLoading ? "Loading colleges…" : "Select College"}</option>
              {colleges.map((option) => (
                <option key={option} value={option}>{option}</option>
              ))}
            </Form.Select>
            {fieldErrors.college && (
              <Form.Control.Feedback type="invalid">
                {fieldErrors.college.message}
              </Form.Control.Feedback>
            )}
            {isMain && (
              <Form.Check
                type="checkbox"
                label="Use for all co-authors"
                className="researcher-panel__copy-option"
                {...register("sameCollege")}
              />
            )}
          </Form.Group>

          <Form.Group className="custom-input">
            <Form.Label className="custom-label">
              <span className="text-danger">*</span> Department
            </Form.Label>
            <Form.Select
              className="custom-control"
              disabled={departmentsLoading || !college || (sameDepartment && !isMain)}
              isInvalid={Boolean(fieldErrors.dept)}
              aria-invalid={Boolean(fieldErrors.dept)}
              value={department || ""}
              {...register(`researchers.${index}.dept`, {
                required: "Select the researcher's department.",
                validate: (value) => departmentOptions.includes(value) || "Select a department from the selected college.",
              })}
            >
              <option value="">{college ? "Select Department" : "Select College first"}</option>
              {departmentOptions.map((option) => (
                <option key={option} value={option}>{option}</option>
              ))}
            </Form.Select>
            {fieldErrors.dept && (
              <Form.Control.Feedback type="invalid">
                {fieldErrors.dept.message}
              </Form.Control.Feedback>
            )}
            {isMain && (
              <Form.Check
                type="checkbox"
                label="Use for all co-authors"
                className="researcher-panel__copy-option"
                {...register("sameDept")}
              />
            )}
          </Form.Group>
        </div>
      </div>
    </section>
  );
}

const getUserAccount = (userData) => {
  if (!userData) return userData;

  return {
    ...userData,
    ...(userData.User || {}),
    ...(userData.UserAccount || {}),
    ...(userData.User?.UserAccount || {}),
  };
};

const getFirstAvailableValue = (source, keys) =>
  keys
    .map((key) => source?.[key])
    .find((value) => value !== undefined && value !== null && value !== "");

const getApiErrorMessage = (response) => {
  const responseData = response?.data;

  if (typeof responseData === "string" && responseData.length < 240) {
    return responseData;
  }

  return (
    responseData?.message ||
    responseData?.error ||
    "We couldn't submit the application. Please try again in a moment."
  );
};

function ApplicationProgress({ currentStep }) {
  const steps = [
    { number: 1, label: "Research details" },
    { number: 2, label: "Requirements" },
  ];

  return (
    <ol className="research-application__progress" aria-label="Application progress">
      {steps.map((item) => {
        const isComplete = item.number < currentStep;
        const isCurrent = item.number === currentStep;

        return (
          <li
            key={item.number}
            className={`${isComplete ? "is-complete" : ""} ${
              isCurrent ? "is-current" : ""
            }`}
            aria-current={isCurrent ? "step" : undefined}
          >
            <span>{isComplete ? <FiCheck /> : item.number}</span>
            <strong>{item.label}</strong>
          </li>
        );
      })}
    </ol>
  );
}

function BudgetBreakdown({
  items = [],
  checkedValues,
  register,
  setValue,
  totalAmount,
  customItems,
  addCustomItem,
  removeCustomItem,
  customErrors,
}) {
  const formatCurrencyInput = (value) => {
    const sanitizedValue = value.replace(/,/g, "").replace(/[^0-9.]/g, "");
    if (!sanitizedValue) return "";

    const [integerPart = "", ...decimalParts] = sanitizedValue.split(".");
    const normalizedInteger = integerPart.replace(/^0+(?=\d)/, "") || "0";
    const groupedInteger = normalizedInteger.replace(/\B(?=(\d{3})+(?!\d))/g, ",");

    if (!sanitizedValue.includes(".")) return groupedInteger;

    return `${groupedInteger}.${decimalParts.join("").slice(0, 2)}`;
  };

  const formatAmount = (event, name) => {
    const numericValue = event.target.value.replace(/,/g, "");
    if (numericValue === "" || Number.isNaN(Number(numericValue))) return;

    const formattedValue = Number(numericValue).toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    event.target.value = formattedValue;
    setValue(name, formattedValue);
  };

  const updateAmount = (event, name) => {
    const formattedValue = formatCurrencyInput(event.target.value);
    event.target.value = formattedValue;
    setValue(name, formattedValue, { shouldDirty: true });
  };

  return (
    <div className="budget-breakdown">
      <div className="budget-breakdown__header">
        <span>Maintenance / operational fund</span>
        <span>Amount (PHP)</span>
      </div>

      {items.map((item, index) => (
        <div className="budget-breakdown__row" key={item.id}>
          <Form.Check
            type="checkbox"
            label={item.fund_name}
            {...register(`breakdown.${index}.checked`)}
          />
          <input
            type="hidden"
            defaultValue={item.id}
            {...register(`breakdown.${index}.fund_id`)}
          />
          <Form.Control
            type="text"
            inputMode="decimal"
            aria-label={`${item.fund_name} amount`}
            className="text-end"
            placeholder="0.00"
            disabled={!checkedValues?.[index]?.checked}
            {...register(`breakdown.${index}.amount`)}
            onInput={event => updateAmount(event, `breakdown.${index}.amount`)}
            onBlur={event => formatAmount(event, `breakdown.${index}.amount`)}
          />
        </div>
      ))}

      {customItems.map((item, index) => {
        const name = `customBudget.${index}`;
        const fieldErrors = customErrors?.[index];
        return (
          <div className="budget-breakdown__row budget-breakdown__row--custom" key={item.id}>
            <div>
              <Form.Control
                aria-label={`Budget item ${index + 1} name`}
                placeholder="Expense name"
                maxLength={150}
                required
                isInvalid={Boolean(fieldErrors?.custom_name)}
                {...register(`${name}.custom_name`, {
                  validate: value => Boolean(value?.trim()) || "Enter an expense name.",
                })}
              />
              {fieldErrors?.custom_name && <Form.Control.Feedback type="invalid">{fieldErrors.custom_name.message}</Form.Control.Feedback>}
            </div>
            <div className="budget-breakdown__custom-amount">
              <div>
                <Form.Control
                  aria-label={`Budget item ${index + 1} amount (PHP)`}
                  className="text-end"
                  inputMode="decimal"
                  placeholder="0.00"
                  required
                  isInvalid={Boolean(fieldErrors?.amount)}
                  {...register(`${name}.amount`, {
                    validate: value => {
                      const amount = Number(String(value || "").replace(/,/g, ""));
                      return (amount >= 0.01 && amount <= 99999999.99) || "Enter an amount from ₱0.01 to ₱99,999,999.99.";
                    },
                  })}
                  onInput={event => updateAmount(event, `${name}.amount`)}
                  onBlur={event => formatAmount(event, `${name}.amount`)}
                />
                {fieldErrors?.amount && <Form.Control.Feedback type="invalid">{fieldErrors.amount.message}</Form.Control.Feedback>}
              </div>
              <Button type="button" variant="outline-danger" aria-label={`Remove budget item ${index + 1}`} onClick={() => removeCustomItem(index)}>
                <FiTrash2 aria-hidden="true" />
              </Button>
            </div>
          </div>
        );
      })}
      <div className="budget-breakdown__add">
        <Button
          type="button"
          variant="outline-primary"
          className="research-application__add-button"
          onClick={() => addCustomItem({ custom_name: "", amount: "" })}
        >
          <FiPlus aria-hidden="true" />
          Add budget item
        </Button>
      </div>

      <div className="budget-breakdown__total">
        <strong>Overall total</strong>
        <Form.Control
          readOnly
          value={(totalAmount || 0).toLocaleString("en-PH", {
            minimumFractionDigits: 2,
          })}
          aria-label="Overall total amount"
          className="text-end"
        />
      </div>
    </div>
  );
}

function FormActions({ step, onBack, onCancel, onNext, isRevision = false, disabled = false }) {
  return (
    <div className="research-application__actions">
      <div>
        {step === 1 ? (
          <Button type="button" className="btn-outline-custom" onClick={onCancel}>
            <FiX />
            Cancel
          </Button>
        ) : (
          <Button type="button" className="btn-outline-custom" onClick={onBack}>
            <FiArrowLeft />
            Back
          </Button>
        )}
      </div>

      <div className="research-application__actions-primary">
        <Button type="button" className="btn-outline-custom">
          <FiSave />
          Save as Draft
        </Button>
        {step === 1 ? (
          <Button
            type="button"
            className="btn-confirmation-custom"
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              onNext();
            }}
          >
            Next
            <FiArrowRight />
          </Button>
        ) : (
          <Button className="btn-confirmation-custom" type="submit" disabled={disabled}>
            <FiSend />
            {isRevision ? "Resubmit Application" : "Submit Application"}
          </Button>
        )}
      </div>
    </div>
  );
}

function ApplicationForm() {
  const history = useHistory();
  const revisionId = new URLSearchParams(window.location.search).get("revise");
  const [revisionDocuments, setRevisionDocuments] = useState([]);
  const [isMinorRevision, setIsMinorRevision] = useState(false);
  const [revisionReady, setRevisionReady] = useState(!revisionId);
  const userContext = useContext(UserContext);
  const { user: contextUser } = userContext?.data || {};
  const [step, setStep] = useState(1);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [step]);

  const [categories, setCategories] = useState([]);
  const [representative, setRepresentative] = useState([]);
  const [documentTypes, setDocumentTypes] = useState([]);
  const [writeProposal, setWriteProposal] = useState(false);
  const [writeLetter, setWriteLetter] = useState(false);
  const [departments, setDepartments] = useState([]);
  const [departmentsLoading, setDepartmentsLoading] = useState(true);
  const [departmentsError, setDepartmentsError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showValidationSummary, setShowValidationSummary] = useState(false);
  const [submissionError, setSubmissionError] = useState("");
  const [budgetBreakdown, setBudgetBreakdown] = useState();
  const [loggedInUser, setLoggedInUser] = useState(null);
  const name = formatDisplayName(localStorage.getItem("name"));
  const {
    control,
    handleSubmit,
    register,
    setValue,
    getValues,
    watch,
    reset,
    clearErrors,
    trigger,
    formState: { errors },
  } = useForm({
    defaultValues: createDefaultValues(),
  });

  const { fields: researchers, append: addResearcher, remove: removeResearcher } = useFieldArray({
    control,
    name: "researchers",
  });

  const { fields: customBudgetItems, append: addCustomBudgetItem, remove: removeCustomBudgetItem } = useFieldArray({
    control,
    name: "customBudget",
  });
  const customBudgetValues = useWatch({ control, name: "customBudget" }) || [];

  const breakdownValues =
    useWatch({
      control,
      name: "breakdown",
    }) || [];
  const proposalAnswers = useWatch({ control, name: "proposalAnswers" });
  const answeredSections = (proposalAnswers || []).filter(answer => answer?.trim()).length;
  const documentValues =
    useWatch({
      control,
      name: "documents",
    }) || [];
  const checkedValues = watch("breakdown");
  const purposeId = useWatch({ control, name: "purpose_id" });

  const totalAmount = [...breakdownValues.filter(item => item?.checked), ...customBudgetValues]
    .reduce((total, item) => total + (Number(String(item?.amount || "").replace(/,/g, "")) || 0), 0);

  useEffect(() => {
    const fetchDepartments = async () => {
      try {
        const response = await new ResearchApplicationAPI().fetchDepartments();
        if (!response.ok || !Array.isArray(response.data?.Departments)) {
          throw new Error("Departments could not be loaded.");
        }
        setDepartments(response.data.Departments);
      } catch (error) {
        setDepartmentsError("Colleges and departments could not be loaded. Please reload the page to try again.");
      } finally {
        setDepartmentsLoading(false);
      }
    };

    fetchDepartments();
  }, []);

  useEffect(() => {
    const loadLoggedInUser = async () => {
      const contextAccount = getUserAccount(contextUser);
      if (contextAccount) {
        setLoggedInUser(contextAccount);
        return;
      }

      const userId = localStorage.getItem("id");
      if (!userId) return;

      const response = await new Auth().profile(userId);
      if (response.ok) {
        setLoggedInUser(getUserAccount(response.data));
      }
    };

    loadLoggedInUser();
  }, [contextUser]);

  useEffect(() => {
    if (!loggedInUser) return;

    const fullNameParts = (name || "").split(" ").filter(Boolean);
    const setResearcherValueIfEmpty = (field, value) => {
      const fieldName = `researchers.0.${field}`;
      if (value && !getValues(fieldName)) {
        setValue(fieldName, value);
      }
    };

    setResearcherValueIfEmpty(
      "id_number",
      getFirstAvailableValue(loggedInUser, [
        "school_id",
        "employee_id",
        "student_id",
      ])
    );
    setResearcherValueIfEmpty(
      "first_name",
      getFirstAvailableValue(loggedInUser, ["first_name", "firstName"]) ||
      fullNameParts[0]
    );
    setResearcherValueIfEmpty(
      "last_name",
      getFirstAvailableValue(loggedInUser, ["last_name", "lastName"]) ||
      fullNameParts.slice(1).join(" ")
    );
    setResearcherValueIfEmpty(
      "mobile_number",
      getFirstAvailableValue(loggedInUser, [
        "mobile_number",
        "mobile_no",
        "mobile",
        "contact_number",
        "phone_number",
      ])
    );
    setResearcherValueIfEmpty(
      "email",
      getFirstAvailableValue(loggedInUser, ["email", "email_address"])
    );
    setResearcherValueIfEmpty(
      "college",
      getFirstAvailableValue(loggedInUser, [
        "college",
        "college_id",
        "college_name",
      ])
    );
    setResearcherValueIfEmpty(
      "dept",
      getFirstAvailableValue(loggedInUser, [
        "dept",
        "department",
        "department_id",
        "department_name",
      ])
    );
  }, [loggedInUser, name, getValues, setValue]);

  useEffect(() => {
    const fetchData = async () => {
      const categoryRes = await new ResearchApplicationAPI().fetchCategories();
      if (categoryRes.ok) {
        setCategories(categoryRes.data.ResearchCategory);
      }

      const docTypesRes =
        await new ResearchApplicationAPI().fetchDocumentTypes();
      if (docTypesRes.ok) {
        const dox = docTypesRes.data.DocumentTypes;
        setDocumentTypes(dox);
      }
    };

    fetchData();
  }, []);

  useEffect(() => {
    const fetchResearchDetails = async () => {
      const res = await new ResearchApplicationAPI().fetchResearchDetails();
      if (res.ok) {
        setBudgetBreakdown(res.data?.Details?.BudgetBreakdownDetails);
        setRepresentative(res?.data?.Details?.EndorsementRepresentative);
      } else {
        console.log("error fetching research details");
      }
    };

    fetchResearchDetails();
  }, []);

  useEffect(() => {
    if (budgetBreakdown?.length) {
      const breakdownDefaults = budgetBreakdown.map((item) => ({
        checked: false,
        fund_id: item.id,
        amount: "",
      }));

      reset((prev) => ({
        ...prev,
        breakdown: breakdownDefaults,
      }));
    }
  }, [budgetBreakdown, reset]);

  useEffect(() => {
    if (!revisionId || !budgetBreakdown) return;
    setRevisionReady(false);
    let active = true;
    const load = async () => {
      try {
        const response = await new ResearchApplicationAPI().fetchWorkflow(revisionId);
        if (!response.ok || !response.data.workflow.can_resubmit) throw new Error(response.data?.message || "This research is not available for revision.");
        if (!active) return;
        const research = response.data.research;
        const minorRevision = response.data.workflow.revision_type === "urb_minor";
        setIsMinorRevision(minorRevision);
        setRevisionDocuments(research.ResearchDocuments || []);
        const investigators = research.ResearchInvestigators || [];
        reset({
          ...createDefaultValues(),
          title: research.title,
          category: String(research.category || "").split(",").map(value => value.trim()).filter(Boolean),
          purpose_id: 2,
          version_number: minorRevision ? String(research.version_number || "1") : String((Number(String(research.version_number || "1").replace(/^v/i, "")) || 1) + 1),
          research_duration: research.research_duration,
          ethical_considerations: Boolean(research.ethical_considerations),
          submitted_by: research.submitted_by,
          submitted_date: new Date().toISOString().split("T")[0],
          researchers: investigators.length
            ? investigators.map((investigator) => ({
                ...investigator,
                savedAffiliation: { college: investigator.college, dept: investigator.dept },
              }))
            : [{}],
          customBudget: (research.BudgetBreakdowns || []).filter(item => item.custom_name).map(item => ({
            custom_name: item.custom_name,
            amount: String(item.amount),
          })),
          breakdown: budgetBreakdown.map((fund) => {
            const entry = research.BudgetBreakdowns?.find((item) => Number(item.fund_id) === Number(fund.id));
            return { checked: Boolean(entry), fund_id: fund.id, amount: entry ? String(entry.amount) : "" };
          }),
        });
        setRevisionReady(true);
      } catch (error) { if (active) setSubmissionError(error.message); }
    };
    load();
    return () => { active = false; };
  }, [revisionId, budgetBreakdown, reset]);

  const onSubmit = async (data) => {
    if (!revisionReady) return;
    setShowValidationSummary(false);
    setSubmissionError("");
    setLoading(true);

    try {
      let typedLetter;
      if (writeLetter) {
        try {
          typedLetter = await createLetterOfIntentFile(data.letterOfIntent);
        } catch (error) {
          console.error(error);
          setSubmissionError("The typed Letter of Intent could not be prepared. Try again or upload it as a file.");
          window.scrollTo({ top: 0, behavior: "smooth" });
          return;
        }
      }

      const proposalDocumentId = documentTypes.find(doc => doc.document_name === RESEARCH_PROPOSAL)?.id;
      const typedProposal = writeProposal && proposalDocumentId
        ? await createItemizedProposalFile(data.title, data.proposalAnswers)
        : null;
      const letterDocumentId = documentTypes.find(doc => doc.document_name === LETTER_OF_INTENT)?.id;
      const api = new ResearchApplicationAPI();
      const saveResearch = revisionId ? (data) => api.resubmitResearch(revisionId, data) : (data) => api.createFullResearch(data);
      const researchResponse = await saveResearch({
          title: data.title,
          category: data.category.filter(Boolean).join(","),
          purpose_id: data.purpose_id,
          version_number: data.version_number,
          research_duration: data.research_duration,
          ethical_considerations: data.ethical_considerations ? 1 : 0,
          submitted_by: data.submitted_by,
          submitted_date: data.submitted_date,
          status_id: 3,

          research_investigators: data.researchers.map((r) => ({
              id_number: r.id_number,
              first_name: r.first_name,
              middle_name: r.middle_name,
              last_name: r.last_name,
              mobile_number: r.mobile_number,
              email: r.email,
              college: r.college,
              dept: r.dept,
            })),

          budget_breakdowns: [
            ...data.breakdown.filter(item => item.checked).map(item => ({
              fund_id: Number(item.fund_id),
              amount: parseFloat(String(item.amount).replace(/,/g, "")),
            })),
            ...data.customBudget.map(item => ({
              custom_name: item.custom_name.trim(),
              amount: Number(String(item.amount).replace(/,/g, "")),
            })),
          ],
        });

      if (!researchResponse.ok) {
        setSubmissionError(getApiErrorMessage(researchResponse));
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }

      const researchId = researchResponse.data.Research.id;
      let failedDocumentUploads = 0;

      for (const document of data.documents || []) {
        if (!document?.document_title_id) continue;

        const isLetter = String(document.document_title_id) === String(letterDocumentId);
        const isProposal = String(document.document_title_id) === String(proposalDocumentId);
        const file = (isProposal && typedProposal) || (isLetter && typedLetter) || document.file?.[0];
        if (!(file instanceof File)) continue;

        const response = await api.createDocument({
          research_id: researchId,
          document_title_id: document.document_title_id,
          file,
        });

        if (!response.ok) {
          failedDocumentUploads += 1;
          console.warn(
            `Failed to upload document with title ID ${document.document_title_id}`
          );
        }
      }

      if (failedDocumentUploads > 0) {
        toast.error(
          `Research was created, but ${failedDocumentUploads} supporting ${
            failedDocumentUploads === 1 ? "document" : "documents"
          } failed to upload.`
        );
        history.push("/dashboard");
        return;
      }

      toast.success(revisionId ? "Revised research resubmitted successfully." : "Research application submitted successfully.");
      history.push("/dashboard");
    } catch (error) {
      console.error(error);
      setSubmissionError(
        "We couldn't reach the server. Check your connection and try submitting again."
      );
      window.scrollTo({ top: 0, behavior: "smooth" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setValue("submitted_by", name || "");
    setValue("submitted_date", new Date().toISOString().split("T")[0]);
  }, [name, setValue]);

  const focusFirstInvalidField = () => {
    window.setTimeout(() => {
      const firstInvalidField = document.querySelector(
        ".research-application .is-invalid, .research-application [aria-invalid='true']"
      );
      firstInvalidField?.focus();
      firstInvalidField?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 0);
  };

  const handleInvalidSubmit = (validationErrors) => {
    const hasResearchDetailsErrors = Boolean(
      validationErrors.title ||
        validationErrors.category ||
        validationErrors.version_number ||
        validationErrors.researchers
    );

    setSubmissionError("");
    setShowValidationSummary(true);
    if (hasResearchDetailsErrors) setStep(1);
    focusFirstInvalidField();
  };

  const handleNext = async () => {
    const isResearchDetailsValid = await trigger([
      "title",
      "category",
      "version_number",
      "researchers",
    ]);

    if (!isResearchDetailsValid) {
      setShowValidationSummary(true);
      focusFirstInvalidField();
      return;
    }

    setShowValidationSummary(false);
    setStep(2);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleFormSubmit = async (event) => {
    event.preventDefault();

    if (step === 1) {
      await handleNext();
      return;
    }

    handleSubmit(onSubmit, handleInvalidSubmit)(event);
  };

  return (
    <main className="application-form research-application">
      {loading && <TransparentLoader />}
      <div className="form-container">
        <header className="research-application__page-header">
          <div>
            {revisionId && <p className="text-white">{isMinorRevision ? "Minor URB revision: edit your application and resubmit directly to the assigned URB reviewers. The version stays the same." : "Revision: edit your returned application. Its version increases when you resubmit."}</p>}
            <span className="research-application__eyebrow">
              Research proposal
            </span>
            <h1>{revisionId ? "Revise Research Application" : "New Research Application"}</h1>
            <p>
              Complete the research details and supporting requirements before
              submitting the application for review.
            </p>
          </div>
          <span className="research-application__step-count">Step {step} of 2</span>
        </header>

        <ApplicationProgress currentStep={step} />

        <Form className="form" noValidate onSubmit={handleFormSubmit}>
          {(showValidationSummary || submissionError) && (
            <div
              className="research-application__error-summary"
              role="alert"
              tabIndex="-1"
            >
              <FiAlertCircle aria-hidden="true" />
              <div>
                <strong>
                  {submissionError
                    ? "We couldn't submit your application"
                    : "Please complete the required fields"}
                </strong>
                <p>
                  {submissionError ||
                    "Check the fields highlighted below. Each one includes a message explaining what is needed."}
                </p>
              </div>
            </div>
          )}
          {step === 1 && (
            <>
              <FormCard className="research-application__card">
                <SectionHeader
                  number="I"
                  title="Research Overview"
                  description="Start with a clear working title for the proposed study."
                />
                <Form.Group className="research-application__title-field">
                  <Form.Label>
                    Research title <span className="text-danger">*</span>
                  </Form.Label>
                  <Form.Control
                    as="textarea"
                    rows={3}
                    placeholder="Enter the complete title of the research proposal"
                    isInvalid={Boolean(errors.title)}
                    aria-invalid={Boolean(errors.title)}
                    {...register("title", {
                      required: "Enter the research title.",
                    })}
                  />
                  {errors.title && (
                    <Form.Control.Feedback type="invalid">
                      {errors.title.message}
                    </Form.Control.Feedback>
                  )}
                </Form.Group>
              </FormCard>

              <FormCard className="research-application__card">
                <SectionHeader
                  number="II"
                  title="Research Agenda Category"
                  description="Select every category that applies to the proposed research."
                />
                <div
                  className={`research-application__category-grid ${
                    errors.category ? "is-invalid" : ""
                  }`}
                  aria-invalid={Boolean(errors.category)}
                >
                  {categories.map((item) => (
                    <label
                      className="research-application__category-option"
                      key={item.id}
                    >
                      <Form.Check.Input
                        type="checkbox"
                        {...register("category", {
                          validate: (value) =>
                            value?.length > 0 ||
                            "Select at least one research agenda category.",
                        })}
                        value={item.id}
                      />
                      <span>{item.research_name}</span>
                    </label>
                  ))}
                </div>
                {errors.category && (
                  <div className="invalid-feedback d-block">
                    {errors.category.message}
                  </div>
                )}
              </FormCard>

              <FormCard className="research-application__card">
                <SectionHeader
                  number="III"
                  title="Purpose of Submission"
                  description="Let the reviewers know whether this is a new or revised application."
                />
                <div className="research-application__purpose-grid">
                  <fieldset className="research-application__radio-group">
                    <legend>Submission type</legend>
                    <Form.Check
                      id="purpose-initial"
                      label="Initial submission"
                      type="radio"
                      value={1}
                      checked={String(purposeId) === "1"}
                      disabled={Boolean(revisionId)}
                      {...register("purpose_id")}
                    />
                    <Form.Check
                      id="purpose-resubmission"
                      label="Resubmission"
                      type="radio"
                      value={2}
                      checked={String(purposeId) === "2"}
                      disabled={Boolean(revisionId)}
                      {...register("purpose_id")}
                    />
                  </fieldset>
                  <Form.Group>
                    <Form.Label>
                      {String(purposeId) === "2" && (
                        <span className="text-danger">*</span>
                      )}{" "}
                      Version number
                    </Form.Label>
                    <Form.Control
                      type="text"
                      readOnly
                      placeholder="Assigned automatically"
                      isInvalid={Boolean(errors.version_number)}
                      aria-invalid={Boolean(errors.version_number)}
                      {...register("version_number", {
                        validate: (value) =>
                          String(getValues("purpose_id")) !== "2" ||
                          Boolean(value?.trim()) ||
                          "Enter the version number for this resubmission.",
                      })}
                    />
                    {errors.version_number && (
                      <Form.Control.Feedback type="invalid">
                        {errors.version_number.message}
                      </Form.Control.Feedback>
                    )}
                  </Form.Group>
                </div>
              </FormCard>

              <FormCard className="research-application__card research-application__card--investigators">
                <SectionHeader
                  number="IV"
                  title="Investigators"
                  description="The main author is required. Add co-authors only when they are part of the research team."
                />
                <div className="research-application__researchers">
                  {departmentsError && <p role="alert" className="text-danger">{departmentsError}</p>}
                  {researchers.map((researcher, index) => (
                    <ResearcherSection
                      key={`${researcher.id}-${index}`}
                      index={index}
                      isMain={index === 0}
                      control={control}
                      errors={errors.researchers}
                      register={register}
                      setValue={setValue}
                      departments={departments}
                      departmentsLoading={departmentsLoading}
                      savedAffiliation={researcher.savedAffiliation}
                      onRemove={index > 0 ? () => removeResearcher(index) : undefined}
                    />
                  ))}
                  <Button
                    type="button"
                    variant="outline-primary"
                    className="research-application__add-button"
                    disabled={!revisionReady}
                    onClick={() => addResearcher({ id_number: "" })}
                  >
                    <FiPlus aria-hidden="true" />
                    Add co-author
                  </Button>
                </div>
              </FormCard>
            </>
          )}

          {step === 2 && (
            <>
              <FormCard className="research-application__card">
                <SectionHeader
                  number="V"
                  title="Project Details"
                  description="Provide the expected duration and identify whether ethics clearance is required."
                />
                <div className="research-application__field-grid research-application__field-grid--compact">
                  <TextInputCustom
                    label="Duration (semesters)"
                    type="number"
                    min="1"
                    required
                    error={errors.research_duration?.message}
                    placeholder="e.g. 2"
                    {...register("research_duration", {
                      required: "Enter the expected research duration.",
                      min: {
                        value: 1,
                        message: "Duration must be at least one semester.",
                      },
                    })}
                  />
                  <div className="research-application__ethics-option">
                    <Form.Check
                      id="ethical-considerations"
                      label="This research involves human participants"
                      type="switch"
                      {...register("ethical_considerations")}
                    />
                    <small>Ethics review by the UERC will be required.</small>
                  </div>
                </div>
              </FormCard>

              <FormCard className="research-application__card">
                <SectionHeader
                  number="VI"
                  title="Submission Details"
                  description="These details are filled automatically from your account."
                />
                <div className="research-application__field-grid research-application__field-grid--two">
                  <TextInputCustom
                    label="Submitted by"
                    type="text"
                    readOnly
                    {...register("submitted_by")}
                  />
                  <TextInputCustom
                    label="Submission date"
                    type="date"
                    readOnly
                    {...register("submitted_date")}
                  />
                </div>
              </FormCard>

              <FormCard className="research-application__card">
                <SectionHeader
                  number="VII"
                  title="Endorsement"
                  description="Endorsers will review the application after it is submitted."
                />
                <div className="research-application__endorsements">
                  {representative.map((item, index) => (
                    <div
                      className="research-application__endorsement-row"
                      key={item.id}
                    >
                      <input
                        type="hidden"
                        defaultValue={item.id}
                        {...register(
                          `endorsements.${index}.endorsement_rep_id`
                        )}
                      />
                      <TextInputCustom
                        disabled
                        label={
                          item.UserAccount?.UserRole?.role_desc || "Endorser"
                        }
                        type="text"
                        placeholder={`${item.first_name} ${item.last_name}`}
                        {...register(
                          `endorsements.${index}.endorsement_rep_name`
                        )}
                      />
                      <TextInputCustom
                        label="Status"
                        type="text"
                        disabled
                        placeholder="Not yet endorsed"
                      />
                    </div>
                  ))}
                </div>
              </FormCard>

              <FormCard className="research-application__card">
                <SectionHeader
                  title="Supporting Requirements"
                  description="Upload supporting files in PDF, Word, or Excel format, or complete your letter or proposal in the form."
                  icon={<FiFileText />}
                />
                <div className="research-application__documents">
                  {documentTypes.map((doc, index) => {
                    const selectedFile = documentValues[index]?.file?.[0];
                    const existingDocument = getLatestDocument(revisionDocuments, doc.id);
                    const documentError = errors.documents?.[index]?.file;
                    const isLetter = doc.document_name === LETTER_OF_INTENT;
                    const isProposal = doc.document_name === RESEARCH_PROPOSAL;
                    const writing = isLetter ? writeLetter : isProposal && writeProposal;
                    const proposalEditorId = `proposal-editor-${doc.id}`;
                    const letterEditorId = `letter-editor-${doc.id}`;
                    const isUploadable = UPLOADABLE_DOCUMENTS.has(
                      doc.document_name
                    );

                    return (
                      <section className="document-requirement" key={doc.id}>
                        <div className="document-requirement__content">
                          <h3>
                            {doc.document_name}{" "}
                            {isUploadable && (
                              <span className="text-danger">*</span>
                            )}
                          </h3>
                          <p>{DOCUMENT_DESCRIPTIONS[doc.document_name]}</p>
                          {existingDocument && <div className="revision-document">
                            <FiFileText aria-hidden="true" />
                            <div className="revision-document__details">
                              <strong>{getDocumentName(existingDocument.document_filepath)}</strong>
                              <span>{writing ? "Your written document will replace this file." : selectedFile ? "Will be replaced by your selected file." : "Current file is retained unless you replace it."}</span>
                            </div>
                            <a href={getDocumentUrl(existingDocument.document_filepath, BASE_URL)} target="_blank" rel="noopener noreferrer">View current file</a>
                          </div>}
                        </div>

                        {isUploadable && (
                          <div
                            className={`document-requirement__upload ${
                              selectedFile
                                ? "document-requirement__upload--selected"
                                : ""
                            } ${documentError ? "document-requirement__upload--invalid" : ""}`}
                          >
                            <div hidden={writing}>
                              <label htmlFor={`document-${doc.id}`}>
                                {selectedFile ? <FiCheck /> : <FiUploadCloud />}
                                <span>
                                  {selectedFile ? "Change selected file" : existingDocument ? "Replace file (optional)" : "Choose file"}
                                </span>
                              </label>
                              <Form.Control
                                id={`document-${doc.id}`}
                                type="file"
                                accept=".pdf,.doc,.docx,.xls,.xlsx"
                                aria-describedby={`document-formats-${doc.id}`}
                                isInvalid={Boolean(documentError)}
                                aria-invalid={Boolean(documentError)}
                                {...register(`documents.${index}.file`, {
                                  validate: (files) =>
                                    writing ||
                                    files?.length > 0 ||
                                    Boolean(getLatestDocument(revisionDocuments, doc.id)) ||
                                    `Upload the ${doc.document_name}.`,
                                })}
                              />
                              <small id={`document-formats-${doc.id}`} className="document-requirement__formats">
                                Accepted files: PDF, Word (.doc, .docx), and Excel (.xls, .xlsx).
                              </small>
                              {selectedFile && (
                                <div
                                  className="document-requirement__file-status"
                                  role="status"
                                  title={selectedFile.name}
                                >
                                  <FiCheck aria-hidden="true" />
                                  <span>
                                    <strong>File selected</strong>
                                    <small>{selectedFile.name}</small>
                                  </span>
                                </div>
                              )}
                              {documentError && (
                                <div className="document-requirement__file-error">
                                  <FiAlertCircle aria-hidden="true" />
                                  <span>{documentError.message}</span>
                                </div>
                              )}
                            </div>
                            <input
                              type="hidden"
                              defaultValue={doc.id}
                              {...register(`documents.${index}.document_title_id`)}
                            />
                            {isProposal && (
                              <button
                                className="document-requirement__letter-toggle"
                                type="button"
                                aria-expanded={writing}
                                aria-controls={proposalEditorId}
                                onClick={() => {
                                  setWriteProposal(value => !value);
                                  clearErrors([`documents.${index}.file`, "proposalAnswers"]);
                                }}
                              >
                                {writing ? "Upload a file instead" : "Fill out proposal"}
                                <FiChevronDown aria-hidden="true" />
                              </button>
                            )}
                            {isLetter && (
                              <button
                                className="document-requirement__letter-toggle"
                                type="button"
                                aria-expanded={writing}
                                aria-controls={letterEditorId}
                                onClick={() => {
                                  setWriteLetter(value => !value);
                                  clearErrors([`documents.${index}.file`, "letterOfIntent"]);
                                }}
                              >
                                {writing ? "Upload a file instead" : "Write letter"}
                                <FiChevronDown aria-hidden="true" />
                              </button>
                            )}
                          </div>
                        )}

                        {isProposal && (
                          <div id={proposalEditorId} className="proposal-reference">
                            <a
                              className="proposal-reference__link"
                              href={`${process.env.PUBLIC_URL}/references/F-CRD-001-Research-Application-Form.pdf`}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              <FiFileText aria-hidden="true" />
                              <span>
                                <strong>F-CRD-001 application form</strong>
                                <small>Reference PDF · Opens in a new tab</small>
                              </span>
                              <FiExternalLink aria-hidden="true" />
                            </a>
                            {writing && (
                              <div className="proposal-reference__fields">
                                <div className="proposal-reference__intro">
                                  <h4>Itemized research proposal</h4>
                                  <p>All fields are required. Enter “Not applicable” where appropriate. Your answers will be submitted as a PDF.</p>
                                  <label htmlFor="proposal-progress">{answeredSections} of {proposalSections.length} fields completed</label>
                                  <progress id="proposal-progress" value={answeredSections} max={proposalSections.length} />
                                </div>
                                {proposalGroups.map(({ title, start, end }) => (
                                  <fieldset key={title} className="proposal-reference__group">
                                    <legend>{title}</legend>
                                    {proposalSections.slice(start, end).map((label, index) => {
                                      const fieldIndex = start + index;
                                      const error = errors.proposalAnswers?.[fieldIndex];
                                      const id = `proposal-answer-${fieldIndex}`;
                                      return (
                                        <Form.Group key={label} controlId={id}>
                                          <Form.Label>{label}</Form.Label>
                                          <Form.Control
                                            as="textarea"
                                            rows={3}
                                            aria-required="true"
                                            aria-invalid={Boolean(error)}
                                            aria-describedby={error ? `${id}-error` : undefined}
                                            isInvalid={Boolean(error)}
                                            {...register(`proposalAnswers.${fieldIndex}`, {
                                              validate: value => !writeProposal || Boolean(value?.trim()) || "Enter a response.",
                                            })}
                                          />
                                          {error && <Form.Control.Feedback type="invalid" id={`${id}-error`}>{error.message}</Form.Control.Feedback>}
                                        </Form.Group>
                                      );
                                    })}
                                  </fieldset>
                                ))}
                              </div>
                            )}
                          </div>
                        )}

                        {isLetter && (
                          <Form.Group
                            className="document-requirement__letter-editor"
                            id={letterEditorId}
                            controlId={`letter-text-${doc.id}`}
                            hidden={!writing}
                          >
                            <div className="document-requirement__letter-header">
                              <span aria-hidden="true"><FiEdit3 /></span>
                              <div>
                                <Form.Label>Letter of Intent text</Form.Label>
                                <Form.Text id={`${letterEditorId}-help`}>Your letter will be submitted as a PDF.</Form.Text>
                              </div>
                            </div>
                            <Form.Control
                              as="textarea"
                              rows={8}
                              placeholder="Dear CRD Executive Director,"
                              aria-required={writing}
                              aria-invalid={Boolean(errors.letterOfIntent)}
                              aria-describedby={errors.letterOfIntent ? `${letterEditorId}-error` : `${letterEditorId}-help`}
                              isInvalid={Boolean(errors.letterOfIntent)}
                              {...register("letterOfIntent", {
                                validate: value => !writing || Boolean(value?.trim()) || "Enter your Letter of Intent.",
                              })}
                            />
                            {errors.letterOfIntent && (
                              <Form.Control.Feedback type="invalid" id={`${letterEditorId}-error`}>
                                {errors.letterOfIntent.message}
                              </Form.Control.Feedback>
                            )}
                          </Form.Group>
                        )}

                        {doc.id === 7 && (
                          <BudgetBreakdown
                            items={budgetBreakdown}
                            checkedValues={checkedValues}
                            register={register}
                            setValue={setValue}
                            totalAmount={totalAmount}
                            customItems={customBudgetItems}
                            addCustomItem={addCustomBudgetItem}
                            removeCustomItem={removeCustomBudgetItem}
                            customErrors={errors.customBudget}
                          />
                        )}
                      </section>
                    );
                  })}
                </div>
              </FormCard>
            </>
          )}

          <FormActions
            isRevision={Boolean(revisionId)}
            disabled={loading || !revisionReady}
            step={step}
            onBack={() => setStep(1)}
            onCancel={() => history.push("/dashboard")}
            onNext={handleNext}
          />
        </Form>
      </div>
    </main>
  );
}

export default ApplicationForm;
