import React, { useEffect, useMemo, useState } from "react";
import { Button, Form, Modal } from "react-bootstrap";
import { useForm } from "react-hook-form";
import {
  FiArrowLeft,
  FiArrowRight,
  FiCheck,
  FiExternalLink,
  FiFileText,
  FiHelpCircle,
  FiMessageSquare,
  FiSend,
  FiUser,
  FiX,
} from "react-icons/fi";
import { REVIEW_SECTIONS } from "../../../constants/reviewChecklist";
import Breadcrumbs from "../../../components/Navigation/Breadcrumbs";
import FormCard from "../../../components/Card/FormCard";
import TextInputCustom from "../../../components/Input/TextInputCustom";
import TransparentLoader from "../../../components/Loader/TransparentLoader";
import Loader from "../../../components/Loader/Loader";
import ResearchApplicationAPI from "../../../api/ResearchApplicationAPI";
import { useHistory, useParams } from "react-router-dom";
import { toast } from "react-toastify";
import { documentDescriptions } from "../../../components/Helper/DocumentDescription";
import { BASE_URL } from "../../../constants/url";
import { formatDisplayName } from "../../../utils/formatName";
import { remarkDate, sortReviewRemarks, formatRemarkDate } from "../../../utils/reviewRemarks";
import { buildReviewProgress, getReviewStepLabel } from "../../../utils/researchProgress";
import "../../ResearchApplication/component/research-application.scss";
import "./research-application-review.scss";

const DOCUMENT_TYPES = [
  { id: 1, document_name: "Letter of Intent" },
  { id: 2, document_name: "Research Proposal" },
  { id: 3, document_name: "Researcher/s Curriculum Vitae (CV)" },
  { id: 6, document_name: "Gantt Chart" },
  { id: 7, document_name: "Detailed Budget Breakdown" },
];

const REMARKS_READ_ONLY_ROLE_IDS = new Set([4, 5, 6, 7]);

const getResearchDocuments = (research) => {
  const documents =
    research?.research_documents ||
    research?.ResearchDocuments ||
    research?.researchDocuments ||
    [];

  return documents.map((document) => ({
    ...document,
    document_title_id: Number(
      document.document_title_id ??
        document.document_type_id ??
        document.DocumentType?.id
    ),
    document_filepath:
      document.document_filepath ||
      document.filepath ||
      document.file_path ||
      null,
  }));
};

const isCompletedEndorsement = (endorsement) => {
  const status =
    endorsement?.status || endorsement?.StatusTable?.status || "";

  return (
    Number(endorsement?.status_id) === 6 ||
    String(status).trim().toLowerCase() === "endorsed"
  );
};

const isCurrentUserEndorsement = (endorsement, userID) => {
  const endorserID =
    endorsement?.endorsement_rep_id ??
    endorsement?.user_account_id ??
    endorsement?.User?.UserAccount?.id ??
    endorsement?.User?.UserAccount?.user_id;

  return Number(endorserID) === Number(userID);
};

const getEndorserID = (endorsement) =>
  endorsement?.endorsement_rep_id ??
  endorsement?.user_account_id ??
  endorsement?.User?.UserAccount?.id ??
  endorsement?.User?.UserAccount?.user_id;

const APPROVER_LABELS = [
  "Research Coordinator",
  "Department Chairperson",
  "College Dean",
];

const getEndorsementContext = (roleName, researchTitle) => {
  const title = researchTitle || "this research";

  if (roleName.includes("coordinator")) {
    return {
      actor: "Research Coordinator",
      confirmation: `Are you sure you want to endorse “${title}” to the Department Chairperson?`,
      success: `“${title}” has been endorsed to the Department Chairperson.`,
    };
  }

  if (roleName.includes("chairperson") || roleName.includes("department chair")) {
    return {
      actor: "Department Chairperson",
      confirmation: `Are you sure you want to endorse “${title}” to the College Dean?`,
      success: `“${title}” has been endorsed to the College Dean.`,
    };
  }

  if (roleName.includes("dean")) {
    return {
      actor: "College Dean",
      confirmation: `Are you sure you want to endorse “${title}” to the CRD Staff?`,
      success: `“${title}” has been endorsed to the CRD Staff.`,
    };
  }

  return {
    actor: "Research Reviewer",
    confirmation: `Are you sure you want to endorse “${title}”?`,
    success: `“${title}” has been endorsed successfully.`,
  };
};

function EndorsementDialog({
  mode,
  context,
  error,
  isSubmitting,
  onCancel,
  onConfirm,
  onComplete,
}) {
  const isSuccess = mode === "success";

  return (
    <Modal
      show={Boolean(mode)}
      onHide={isSuccess ? onComplete : onCancel}
      centered
      contentClassName="endorsement-dialog"
      backdrop={isSubmitting ? "static" : true}
      keyboard={!isSubmitting}
    >
      <Modal.Header closeButton={!isSubmitting}>
        <div>
          <span>{isSuccess ? "Review recorded" : "Confirm review"}</span>
          <Modal.Title>{context.actor}</Modal.Title>
        </div>
      </Modal.Header>
      <Modal.Body>
        <span
          className={`endorsement-dialog__icon ${
            isSuccess ? "endorsement-dialog__icon--success" : ""
          }`}
          aria-hidden="true"
        >
          {isSuccess ? <FiCheck /> : <FiHelpCircle />}
        </span>
        <div className="endorsement-dialog__message">
          <h3>{isSuccess ? "Review saved" : "Continue with this review?"}</h3>
          <p>{isSuccess ? context.success : context.confirmation}</p>
          {error && <p className="endorsement-dialog__error">{error}</p>}
        </div>
      </Modal.Body>
      <Modal.Footer>
        {isSuccess ? (
          <Button className="btn-confirmation-custom" onClick={onComplete}>
            Done
          </Button>
        ) : (
          <>
            <Button
              type="button"
              className="btn-outline-custom"
              onClick={onCancel}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="button"
              className="btn-confirmation-custom"
              onClick={onConfirm}
              disabled={isSubmitting}
            >
              {isSubmitting ? "Saving..." : (context.actionLabel || "Yes, endorse")}
            </Button>
          </>
        )}
      </Modal.Footer>
    </Modal>
  );
}

function SectionHeader({ number, title, description, icon, reviewControl }) {
  return (
    <div className="research-application__section-header">
      <span className="research-application__section-number" aria-hidden="true">
        {icon || number}
      </span>
      <div>
        <h2>{number ? `${number}. ${title}` : title}</h2>
        {description && <p>{description}</p>}
      </div>
      {reviewControl}
    </div>
  );
}

function ReviewProgress({ currentStep }) {
  const steps = [
    { number: 1, label: "Application details" },
    { number: 2, label: "Requirements & endorsement" },
  ];

  return (
    <ol className="research-application__progress" aria-label="Review progress">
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

export function ResearcherSection({ index, isMain, register }) {
  const researcherLabel = isMain
    ? "Researcher 1 (Main Author)"
    : `Researcher ${index + 1} (Co-author)`;

  return (
    <section className="researcher-panel researcher-panel--active">
      <div className="researcher-panel__header">
        <div className="researcher-panel__identity">
          <span className="researcher-panel__avatar" aria-hidden="true">
            <FiUser />
          </span>
          <div>
            <h3>{researcherLabel}</h3>
            <p>{isMain ? "Primary author" : "Co-author"}</p>
          </div>
        </div>
        <span className="review-application__readonly-badge">Read only</span>
      </div>

      <div className="researcher-panel__body">
        <div className="research-application__field-grid">
          <TextInputCustom
            label="ID Number"
            type="text"
            disabled
            {...register(`researchers.${index}.id_number`)}
          />
          <TextInputCustom
            label="First Name"
            type="text"
            disabled
            {...register(`researchers.${index}.first_name`)}
          />
          <TextInputCustom
            label="Last Name"
            type="text"
            disabled
            {...register(`researchers.${index}.last_name`)}
          />
          <TextInputCustom
            label="Mobile No."
            type="tel"
            disabled
            {...register(`researchers.${index}.mobile_number`)}
          />
          <TextInputCustom
            label="Email"
            type="email"
            disabled
            {...register(`researchers.${index}.email`)}
          />

          <TextInputCustom
            label="College"
            type="text"
            readOnly
            {...register(`researchers.${index}.college`)}
          />
          <TextInputCustom
            label="Department"
            type="text"
            readOnly
            {...register(`researchers.${index}.dept`)}
          />
        </div>
      </div>
    </section>
  );
}

function ResearchApplicationReviewForm() {
  const [step, setStep] = useState(1);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [step]);

  const [loading, setLoading] = useState(false);
  const { id } = useParams();
  const name = formatDisplayName(localStorage.getItem("name")) || "John Doe";
  const [research, setResearch] = useState();
  const [loadedResearchId, setLoadedResearchId] = useState(null);
  const [workflow, setWorkflow] = useState(null);
  const [workflowError, setWorkflowError] = useState("");
  const [reviewLoadAttempt, setReviewLoadAttempt] = useState(0);
  const [reviewAction, setReviewAction] = useState("endorse");
  const [remarks, setRemarks] = useState("");
  const [remarksHistory, setRemarksHistory] = useState([]);
  const [versionRemarks, setVersionRemarks] = useState([]);
  const [checked, setChecked] = useState(false);
  const [endorsementDialog, setEndorsementDialog] = useState(null);
  const [endorsementError, setEndorsementError] = useState("");
  const [isEndorsing, setIsEndorsing] = useState(false);
  const [reviewedSections, setReviewedSections] = useState([]);
  const userID = localStorage.getItem("id");
  const roleID = Number(localStorage.getItem("role_id"));
  const roleName = (localStorage.getItem("role") || "").toLowerCase();
  const isApplicationOwner = Boolean(
    research?.submitted_by &&
      name &&
      research.submitted_by.trim().toLowerCase() === name.trim().toLowerCase()
  );
  const isListedResearcher = Boolean(
    name &&
      research?.research_investigators?.some(
        (investigator) =>
          investigator.name?.trim().toLowerCase() === name.trim().toLowerCase()
      )
  );
  const isResearcher =
    roleName.includes("researcher") ||
    isApplicationOwner ||
    isListedResearcher;
  const isRemarksReadOnlyRole =
    REMARKS_READ_ONLY_ROLE_IDS.has(roleID) ||
    roleName.includes("chairperson") ||
    roleName.includes("department chair") ||
    roleName.includes("college dean") ||
    roleName.includes("crd staff") ||
    roleName.includes("crd director");
  const canLeaveRemarks = !isResearcher && !isRemarksReadOnlyRole;
  const hasAlreadyEndorsed = [
    ...(research?.endorsements || []),
    ...(remarksHistory || []),
  ].some(
    (endorsement) =>
      isCurrentUserEndorsement(endorsement, userID) &&
      isCompletedEndorsement(endorsement)
  );
  const displayedRemarks = sortReviewRemarks([
    ...remarksHistory.map((entry) => ({ ...entry, version_number: workflow?.version_number || research?.version_number || "1" })),
    ...versionRemarks,
  ].filter((entry) => String(entry.remarks || "").trim()));
  const endorsementSources = research?.endorsements?.length
    ? research.endorsements
    : remarksHistory;
  const approvalProgress = useMemo(() => buildReviewProgress(endorsementSources
    .map((endorsement, index) => {
      const relatedEndorsement = remarksHistory.find(
        (item) => Number(getEndorserID(item)) === Number(getEndorserID(endorsement))
      );
      const user = relatedEndorsement?.User || endorsement?.User;
      const role =
        endorsement?.role_desc ||
        endorsement?.endorsement_rep_role ||
        user?.UserAccount?.UserRole?.role_desc ||
        APPROVER_LABELS[index] ||
        "Approver";
      const approverName =
        formatDisplayName(
          endorsement?.endorsement_rep_name || endorsement?.rep_name
        ) ||
        formatDisplayName(
          user?.first_name,
          user?.middle_name,
          user?.last_name
        ) ||
        "Assigned approver";
      const endorsed =
        isCompletedEndorsement(endorsement) ||
        isCompletedEndorsement(relatedEndorsement);

      return {
        id: getEndorserID(endorsement) ?? `${role}-${index}`,
        role,
        approverName,
        endorsed,
        isUrb: workflow?.assigned_urb.some((member) => Number(member.user_id) === Number(getEndorserID(endorsement))),
        revisionRequired: Number(endorsement.status_id) === 5,
      };
    })
    , workflow?.assigned_urb || [], workflow?.stage === "completed"), [endorsementSources, remarksHistory, workflow?.assigned_urb, workflow?.stage]);
  const endorsementContext = reviewAction === "request_revision"
    ? { actor: workflow?.can_approve_urb ? "URB Member" : "Research Coordinator", actionLabel: "Return for revision", confirmation: workflow?.can_approve_urb ? "Return this research for minor edits? Resubmission returns directly to the assigned URB reviewers with the same version number." : "Return this research to its researcher for revision?", success: "Research returned for revision." }
    : reviewAction === "approve_urb"
      ? { actor: "URB Member", actionLabel: "Yes, approve", confirmation: "Approve this assigned research?", success: "Your URB approval has been recorded. The director can complete the research after all assigned members approve." }
      : getEndorsementContext(roleName, research?.title);
  const history = useHistory();

  const {
    handleSubmit,
    register,
    reset,
  } = useForm({
    defaultValues: {
      title: "",
      category: [],
      purpose_id: 1,
      version_number: "",
      research_duration: "",
      ethical_considerations: false,
      submitted_by: name,
      submitted_date: new Date().toISOString().split("T")[0],
      researchers: Array.from({ length: 5 }, () => ({})),
      documents: [],
    },
  });

  useEffect(() => {
    let isActive = true;

    const loadReview = async () => {
      setLoading(true);
      setResearch(undefined);
      setRemarksHistory([]);
      setWorkflow(null);
      setWorkflowError("");
      setVersionRemarks([]);
      setReviewedSections([]);
      const api = new ResearchApplicationAPI();
      const [researchResponse, commentsResponse, workflowResponse] = await Promise.all([
        api.getResearchById(id),
        api.getAllEndorsementComments(id),
        api.fetchWorkflow(id),
      ]);

      if (!isActive) return;

      if (workflowResponse.ok) {
        setWorkflow(workflowResponse.data.workflow);
        setVersionRemarks(workflowResponse.data.review_history || []);
      } else {
        const message = workflowResponse.data?.message || "";
        setWorkflowError(/Invalid object name ['"](?:dbo\.)?research_versions['"]/i.test(message)
          ? "Review status is unavailable because the server database update for research version history has not been applied. Please contact the system administrator."
          : "The review status could not be loaded. Please try again.");
      }

      const unavailable = [researchResponse.status, workflowResponse.status].some(status => [403, 404].includes(status));
      if (unavailable) {
        setWorkflow(null);
        setWorkflowError("This application is unavailable or you no longer have access to it.");
      } else if (researchResponse.ok) {
        setResearch(researchResponse.data?.Research);
      } else {
        setWorkflowError("The application could not be loaded. Please try again.");
      }

      if (!unavailable && commentsResponse.ok) {
        setRemarksHistory(commentsResponse.data?.Endorsements || []);
      } else if (!unavailable) {
        console.error(
          "Failed to fetch endorsement comments:",
          commentsResponse.data
        );
      }

      setLoadedResearchId(id);
      setLoading(false);
    };

    loadReview();
    return () => {
      isActive = false;
    };
  }, [id, reviewLoadAttempt]);

  useEffect(() => {
    if (!canLeaveRemarks) {
      setChecked(false);
      setRemarks("");
    }
  }, [canLeaveRemarks]);

  // Map research data to form
  useEffect(() => {
    if (research) {
      const researchers = Array.from({ length: 5 }, () => ({}));
      research.research_investigators.forEach((inv, i) => {
        const names = inv.name.split(" ");
        researchers[i] = {
          id_number: inv.id_number,
          first_name: names[0] || "",
          last_name: names.slice(-1)[0] || "",
          mobile_number: inv.mobile_number,
          email: inv.email,
          college: inv.college,
          dept: inv.dept,
          enabled: true,
        };
      });

      const researchDocuments = getResearchDocuments(research);
      const documents = DOCUMENT_TYPES.map((doc) => {
        const existing = researchDocuments.find(
          (document) => document.document_title_id === Number(doc.id)
        );
        return {
          document_title_id: doc.id,
          document_name: doc.document_name,
          file: existing ? existing.document_filepath : null,
        };
      });

      const endorsements = approvalProgress.map((entry) => ({
        endorsement_rep_name: entry.approverName,
        status: getReviewStepLabel(entry),
        endorsement_rep_id: entry.id,
      }));

      reset({
        title: research.title,
        version_number: research.version_number,
        category: research.category.map((c) => c.id),
        research_duration: research.research_duration,
        ethical_considerations: research.ethical_considerations === 1,
        submitted_by: formatDisplayName(research.submitted_by),
        submitted_date: research.submitted_date.split("T")[0],
        researchers,
        documents,
        endorsements,
        purpose_id: research.purpose_id,
      });
    }
  }, [research, approvalProgress, reset]);

  const budgetItems = research?.budget_breakdowns || [];
  const totalAmount = budgetItems.reduce((total, item) => total + (Number(item.amount) || 0), 0);

  const confirmedSections = reviewedSections.filter(key => REVIEW_SECTIONS.some(section => section.key === key));
  const requiresChecklist = [3, 4, 5, 8].includes(roleID) && Boolean(workflow?.can_endorse || workflow?.can_approve_urb);
  const checklistComplete = !requiresChecklist || REVIEW_SECTIONS.every(section => reviewedSections.includes(section.key));
  const sectionReviewControl = key => {
    if (!requiresChecklist) return null;
    const section = REVIEW_SECTIONS.find(item => item.key === key);
    return <label className="review-section-check">
      <input type="checkbox" aria-label={`Reviewed ${section.label}`} checked={reviewedSections.includes(key)} disabled={isEndorsing}
        onChange={event => setReviewedSections(current => event.target.checked ? [...current, key] : current.filter(item => item !== key))} />
      Reviewed
    </label>;
  };

  const handleViewDocument = (doc) => {
    if (!doc || !doc.document_filepath) {
      alert("No document available");
      return;
    }

    let filePath = doc.document_filepath.replace(/\\/g, "/");

    if (!filePath.startsWith("http")) {
      filePath = filePath.replace(/^\/+/, "");
      filePath = `${BASE_URL}/${filePath}`;
    }

    window.open(filePath, "_blank", "noopener,noreferrer");
  };

  const updateEndorsementStatus = async () => {
    if (["endorse", "approve_urb"].includes(reviewAction) && !checklistComplete) {
      setEndorsementError("Review and check every section before proceeding.");
      return;
    }
    setIsEndorsing(true);
    setEndorsementError("");
    try {
      const response = await new ResearchApplicationAPI().reviewResearch(id, reviewAction, remarks, requiresChecklist ? confirmedSections : undefined);
      if (!response.ok) throw new Error(response.data?.message || "The review could not be saved.");
      setEndorsementDialog("success");
    } catch (error) { setEndorsementError(error.message); }
    finally { setIsEndorsing(false); }
  };

  const onSubmit = () => {
    if ((!workflow?.can_endorse && !workflow?.can_approve_urb) || !checklistComplete) return;
    setReviewAction(workflow.can_approve_urb ? "approve_urb" : "endorse");
    setEndorsementError("");
    setEndorsementDialog("confirm");
  };

  const completeResearch = async () => {
    setIsEndorsing(true);
    setWorkflowError("");
    try {
      const response = await new ResearchApplicationAPI().completeResearch(id);
      if (!response.ok) throw new Error(response.data?.message || "Research could not be completed.");
      history.push("/research-application-review");
    } catch (error) { setWorkflowError(error.message); }
    finally { setIsEndorsing(false); }
  };

  const closeEndorsementDialog = () => {
    if (isEndorsing) return;
    setEndorsementError("");
    setEndorsementDialog(null);
  };

  const completeEndorsement = () => {
    setEndorsementDialog(null);
    history.push("/research-application-review");
  };

  if (!research || loadedResearchId !== id) {
    const pending = loading || loadedResearchId !== id;
    return <main className="application-form research-application review-application">
      <div className="form-container">
        <Breadcrumbs title={research?.title} />
        <section className="review-workflow" aria-label="Research application">
          <h1>Review Research Application</h1>
          {pending ? <Loader label="Loading application…" /> : <p role="alert">{workflowError || "This application is unavailable."}</p>}
          {!pending && <Button type="button" className="btn-outline-custom" onClick={() => setReviewLoadAttempt(attempt => attempt + 1)}>Retry application</Button>}
        </section>
      </div>
    </main>;
  }

  return (
    <main className="application-form research-application review-application">
      {loading && <TransparentLoader />}
      <div className="form-container">
        <Breadcrumbs title={research?.title} />
        <header className="research-application__page-header">
          <div>
            <span className="research-application__eyebrow">Research review</span>
            <h1>Review Research Application</h1>
            <p>
              Review the proposal details, supporting requirements, and
              endorsement history before taking action.
            </p>
          </div>
          <span className="research-application__step-count">Step {step} of 2</span>
        </header>

        <section className={`review-workflow review-workflow--${workflow?.stage || (workflowError ? "error" : "loading")}`} aria-label="Research review progress">
          <div className="review-workflow__header">
            <div className="review-workflow__summary">
              <span className="review-workflow__icon" aria-hidden="true">{workflow?.stage === "completed" ? <FiCheck /> : <FiFileText />}</span>
              <div>
                <span className="review-workflow__eyebrow">Current review stage</span>
                <h2 className="review-workflow__stage">{workflow ? ({ coordinator_review: "Research coordinator review", chair_review: "Department chairperson endorsement", dean_review: "College dean endorsement", staff_review: "CRD staff endorsement", revision_required: "Revision required", urb_assignment: "URB reviewer assignment", urb_review: "URB review in progress", director_completion: "Ready for completion", completed: "Approved proposal" })[workflow.stage] : workflowError ? "Review status unavailable" : "Loading review status…"}</h2>
                <p className="review-workflow__description">{workflow && ({ coordinator_review: "Waiting for the coordinator’s decision.", chair_review: "Waiting for the chairperson’s endorsement.", dean_review: "Waiting for the dean’s endorsement.", staff_review: "Waiting for CRD staff endorsement.", revision_required: workflow?.revision_type === "urb_minor" ? "Minor edits requested by URB. Resubmission returns directly to the assigned URB reviewers with the same version number." : "The researcher needs to update and resubmit this application.", urb_assignment: "CRD staff can now select the URB reviewers.", urb_review: "Every assigned URB member must approve before completion.", director_completion: "All required endorsements and any assigned URB approvals are complete. The director can approve this proposal.", completed: "This application has finished the research review process." })[workflow.stage]}</p>
              </div>
            </div>
            {workflow && <span className="review-workflow__version">Version <strong>{workflow.version_number || "1"}</strong></span>}
          </div>
          {workflowError && <p className="review-workflow__error" role="alert">{workflowError}</p>}
          {workflowError && <div className="review-workflow__actions"><Button type="button" className="btn-outline-custom" disabled={loading} onClick={() => setReviewLoadAttempt(attempt => attempt + 1)}>Retry review status</Button></div>}
          {workflow?.revision_remarks && <div className="review-workflow__revision"><FiMessageSquare aria-hidden="true" /><div><strong>Required revisions</strong><p>{workflow.revision_remarks}</p></div></div>}
          {workflow?.can_resubmit && <div className="review-workflow__actions">
            {workflow.can_resubmit && <Button className="btn-confirmation-custom" onClick={() => history.push(`/new-research-application?revise=${id}`)}>Edit and resubmit revision</Button>}
          </div>}
        </section>

        <ReviewProgress currentStep={step} />
        {requiresChecklist && <section className="review-checklist-progress" aria-label="Review checklist">
          <div><strong>Review checklist</strong><span aria-live="polite">{confirmedSections.length} of {REVIEW_SECTIONS.length} sections reviewed</span></div>
          <progress className="review-checklist-progress__accessible" value={confirmedSections.length} max={REVIEW_SECTIONS.length} aria-label="Sections reviewed" />
          <div className="review-checklist-progress__track" aria-hidden="true">
            <span className="review-checklist-progress__fill" style={{ transform: `scaleX(${confirmedSections.length / REVIEW_SECTIONS.length})` }} />
          </div>
          <p>Check Reviewed on each section across both steps to enable {workflow?.can_approve_urb ? "approval" : "endorsement"}.</p>
        </section>}

        <Form className="form" onSubmit={handleSubmit(onSubmit)}>
          {step === 1 && (
            <>
              <FormCard className="research-application__card">
                <SectionHeader
                  number="I"
                  title="Research Overview"
                  reviewControl={sectionReviewControl("overview")}
                  description="The working title submitted by the research team."
                />
                <Form.Group className="research-application__title-field">
                  <Form.Label>Research title</Form.Label>
                  <Form.Control
                    as="textarea"
                    rows={3}
                    value={research?.title || ""}
                    disabled
                  />
                </Form.Group>
              </FormCard>

              <FormCard className="research-application__card">
                <SectionHeader
                  number="II"
                  title="Research Agenda Category"
                  reviewControl={sectionReviewControl("agenda")}
                  description="Categories selected for the submitted proposal."
                />
                <div className="research-application__category-grid">
                  {research?.category?.map((item) => (
                    <label
                      className="research-application__category-option"
                      key={item.id}
                    >
                      <Form.Check.Input type="checkbox" checked disabled readOnly />
                      <span>{item.research_name}</span>
                    </label>
                  ))}
                </div>
              </FormCard>

              <FormCard className="research-application__card">
                <SectionHeader
                  number="III"
                  title="Purpose of Submission"
                  reviewControl={sectionReviewControl("purpose")}
                  description="Submission type and the current proposal version."
                />
                <div className="research-application__purpose-grid">
                  <fieldset className="research-application__radio-group">
                    <legend>Submission type</legend>
                    <Form.Check
                      label="Initial submission"
                      type="radio"
                      checked={research?.purpose_id === 1}
                      disabled
                      readOnly
                    />
                    <Form.Check
                      label="Resubmission"
                      type="radio"
                      checked={research?.purpose_id === 2}
                      disabled
                      readOnly
                    />
                  </fieldset>
                  <Form.Group>
                    <Form.Label>Version number</Form.Label>
                    <Form.Control
                      type="text"
                      value={research?.version_number || ""}
                      disabled
                    />
                  </Form.Group>
                </div>
              </FormCard>

              <FormCard className="research-application__card research-application__card--investigators">
                <SectionHeader
                  number="IV"
                  title="Investigators"
                  reviewControl={sectionReviewControl("investigators")}
                  description="Authors listed on this research application."
                />
                <div className="research-application__researchers">
                  {Array.from(
                    {
                      length: Math.max(
                        research?.research_investigators?.length || 0,
                        1
                      ),
                    },
                    (_, index) => (
                      <ResearcherSection
                        key={index}
                        index={index}
                        isMain={index === 0}
                        register={register}
                      />
                    )
                  )}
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
                  reviewControl={sectionReviewControl("project_details")}
                  description="Expected duration and ethics-review requirements."
                />
                <div className="research-application__field-grid research-application__field-grid--compact">
                  <TextInputCustom
                    label="Duration (semesters)"
                    type="text"
                    {...register("research_duration")}
                    disabled
                  />
                  <div className="research-application__ethics-option">
                    <Form.Check
                      label="This research involves human participants"
                      type="switch"
                      {...register("ethical_considerations")}
                      checked={research?.ethical_considerations === 1}
                      disabled
                      readOnly
                    />
                    <small>Ethics review by the UERC is required.</small>
                  </div>
                </div>
              </FormCard>

              <FormCard className="research-application__card">
                <SectionHeader
                  number="VI"
                  title="Submission Details"
                  reviewControl={sectionReviewControl("submission_details")}
                  description="Applicant and submission date recorded by the system."
                />
                <div className="research-application__field-grid">
                  <TextInputCustom
                    label="Submitted by"
                    type="text"
                    disabled
                    {...register("submitted_by")}
                  />
                  <TextInputCustom
                    label="Submission date"
                    type="date"
                    disabled
                    {...register("submitted_date")}
                  />
                </div>
              </FormCard>

              <FormCard className="research-application__card">
                <SectionHeader
                  number="VII"
                  title="Review decisions"
                  reviewControl={sectionReviewControl("review_decisions")}
                  description="Departmental endorsements, URB approvals, and final CRD completion."
                />
                <div className="research-application__endorsements">
                  {approvalProgress.map((item, index) => (
                    <div
                      className="research-application__endorsement-row"
                      key={item.id}
                    >
                      <TextInputCustom
                        disabled
                        label={item.role || `Representative ${index + 1}`}
                        type="text"
                        value={item.approverName || ""}
                      />
                      <TextInputCustom
                        label="Status"
                        type="text"
                        disabled
                        value={getReviewStepLabel(item)}
                      />
                    </div>
                  ))}
                </div>
              </FormCard>

              <FormCard className="research-application__card">
                <SectionHeader
                  title="Supporting Requirements"
                  reviewControl={sectionReviewControl("supporting_requirements")}
                  description="Review each submitted document before endorsement."
                  icon={<FiFileText />}
                />
                <div className="review-application__documents">
                  {DOCUMENT_TYPES.map((doc) => {
                    const submittedDocument = getResearchDocuments(
                      research
                    ).find(
                      (item) => item.document_title_id === Number(doc.id)
                    );

                    return (
                      <section className="review-document" key={doc.id}>
                        <div className="review-document__content">
                          <h3>{doc.document_name}</h3>
                          <p>{documentDescriptions[doc.document_name]}</p>
                        </div>
                        <div className="review-document__status">
                          {submittedDocument?.document_filepath ? (
                            <>
                              <span className="review-document__submitted">
                                <FiCheck /> Submitted
                              </span>
                              <Button
                                type="button"
                                className="review-document__view"
                                onClick={() =>
                                  handleViewDocument(submittedDocument)
                                }
                              >
                                View <FiExternalLink />
                              </Button>
                            </>
                          ) : (
                            <span className="review-document__missing">
                              Not uploaded
                            </span>
                          )}
                        </div>

                        {doc.id === 7 && (
                          <div className="review-budget">
                            <table aria-label="Detailed budget breakdown">
                              <thead>
                                <tr>
                                  <th scope="col">Maintenance / operational fund</th>
                                  <th scope="col">Amount (PHP)</th>
                                </tr>
                              </thead>
                              <tbody>
                                {budgetItems.map((item, index) => (
                                  <tr key={item.id ?? index}>
                                    <th scope="row">{item.custom_name || item.fund_name || `Budget item ${index + 1}`}</th>
                                    <td>{item.amount == null ? "—" : Number(item.amount).toLocaleString("en-PH", { minimumFractionDigits: 2 })}</td>
                                  </tr>
                                ))}
                                {!budgetItems.length && (
                                  <tr><td colSpan={2} className="review-budget__empty">No budget items listed.</td></tr>
                                )}
                              </tbody>
                              <tfoot>
                                <tr>
                                  <th scope="row">Overall total</th>
                                  <td>{(totalAmount || 0).toLocaleString("en-PH", { minimumFractionDigits: 2 })}</td>
                                </tr>
                              </tfoot>
                            </table>
                          </div>
                        )}
                      </section>
                    );
                  })}
                </div>
              </FormCard>

              <FormCard className="research-application__card review-application__remarks">
                <SectionHeader
                  title="Review Remarks"
                  description={
                    canLeaveRemarks
                      ? "Read previous comments or add one endorsement remark."
                      : "Read remarks left by the application reviewers."
                  }
                  icon={<FiMessageSquare />}
                />

                {approvalProgress.length > 0 && (
                  <div
                    className="review-application__approval-progress"
                    aria-label="Endorsement progress"
                  >
                    <div className="review-application__approval-heading">
                      <strong>Endorsement progress</strong>
                      <span>Coordinator → Chairperson → Dean → CRD staff → URB (optional) → Director</span>
                    </div>
                    <ol>
                      {approvalProgress.map((approver, index) => (
                        <li
                          className={approver.endorsed ? "is-endorsed" : ""}
                          key={approver.id}
                        >
                          <span
                            className="review-application__approval-marker"
                            aria-hidden="true"
                          >
                            {approver.endorsed ? <FiCheck /> : index + 1}
                          </span>
                          <div className="review-application__approver">
                            <strong>{approver.role}</strong>
                            <span>{approver.approverName}</span>
                          </div>
                          <span className="review-application__approval-status">
                            {getReviewStepLabel(approver)}
                          </span>
                        </li>
                      ))}
                    </ol>
                  </div>
                )}

                <div className="review-application__remarks-history">
                  {displayedRemarks.length ? (
                    displayedRemarks
                      .map((endorsement) => (
                        <article
                          className="review-remark"
                          key={`${endorsement.version_number}-${endorsement.endorsement_rep_id}-${endorsement.id || "current"}`}
                        >
                          <div className="review-remark__author">
                            <strong>
                              {endorsement.User?.first_name}{" "}
                              {endorsement.User?.middle_name}{" "}
                              {endorsement.User?.last_name}
                            </strong>
                            <span>
                              <strong className="review-remark__version">Version {endorsement.version_number}</strong>{" · "}
                              {endorsement.role_name || endorsement.User?.UserAccount?.UserRole?.role_desc}
                              {endorsement.StatusTable?.status
                                ? ` · ${endorsement.StatusTable.status}`
                                : ""}
                            </span>
                          </div>
                          {remarkDate(endorsement) ? (
                            <time className="review-remark__date" dateTime={remarkDate(endorsement).toISOString()}>
                              {formatRemarkDate(remarkDate(endorsement))}
                            </time>
                          ) : <span className="review-remark__date">Date unavailable</span>}
                          <p>{endorsement.remarks}</p>
                        </article>
                      ))
                  ) : (
                    <p className="review-application__remarks-empty">
                      No reviewer remarks have been added yet.
                    </p>
                  )}
                </div>

                {canLeaveRemarks &&
                  !remarksHistory?.some(
                    (endorsement) =>
                      Number(endorsement.endorsement_rep_id) ===
                        Number(userID) &&
                      endorsement.remarks &&
                      endorsement.remarks.trim() !== ""
                  ) && (
                    <div className="review-application__remark-entry">
                      <Form.Check
                        type="switch"
                        label="Add a remark"
                        checked={checked}
                        onChange={(event) => setChecked(event.target.checked)}
                      />
                      <Form.Control
                        as="textarea"
                        placeholder="Type your comments or suggestions."
                        rows={5}
                        value={remarks}
                        onChange={(event) => setRemarks(event.target.value)}
                        disabled={!checked}
                      />
                    </div>
                  )}
              </FormCard>
            </>
          )}

          {requiresChecklist && !checklistComplete && step === 2 && <p id="review-checklist-help" className="review-checklist-help">Review all {REVIEW_SECTIONS.length} sections to enable {workflow?.can_approve_urb ? "Approve research" : "Endorse"}.</p>}
          <div className="research-application__actions">
            <Button
              type="button"
              className="btn-outline-custom"
              onClick={() => history.push("/research-application-review")}
            >
              <FiX /> Close
            </Button>

            <div className="research-application__actions-primary">
              {workflow?.can_assign_urb && <Button type="button" className="btn-outline-custom" disabled={isEndorsing} onClick={() => history.push(`/urb-review?research_id=${id}`)}>{workflow.assigned_urb.length ? "Manage URB reviewers" : "Assign URB reviewers"}</Button>}
              {step === 1 ? (
                <Button
                  type="button"
                  className="btn-confirmation-custom"
                  onClick={() => setStep(2)}
                >
                  Next <FiArrowRight />
                </Button>
              ) : (
                <>
                  <Button
                    type="button"
                    className="btn-outline-custom"
                    onClick={() => setStep(1)}
                  >
                    <FiArrowLeft /> Back
                  </Button>
                  {workflow?.can_complete && <Button type="button" className="btn-confirmation-custom" disabled={isEndorsing} onClick={completeResearch}>Approve proposal</Button>}
                  {workflow?.can_request_revision && <Button type="button" className="btn-outline-custom" onClick={() => {
                    if (!remarks.trim()) { toast.warning("Add remarks before requesting revision."); return; }
                    setReviewAction("request_revision"); setEndorsementError(""); setEndorsementDialog("confirm");
                  }}>{workflow?.can_approve_urb ? "Request minor revision" : "Require revision"}</Button>}
                  {(workflow?.can_endorse || workflow?.can_approve_urb) && (
                    <>
                      <Button
                        type="submit"
                        className="btn-confirmation-custom"
                        disabled={isEndorsing || !checklistComplete}
                        aria-describedby={requiresChecklist && !checklistComplete ? "review-checklist-help" : undefined}
                        title={
                          hasAlreadyEndorsed
                            ? "You have already endorsed this application."
                            : undefined
                        }
                      >
                        {hasAlreadyEndorsed ? (
                          <>
                            <FiCheck /> Endorsed
                          </>
                        ) : (
                          <>
                            <FiSend /> {workflow?.can_approve_urb ? "Approve research" : "Endorse"}
                          </>
                        )}
                      </Button>
                    </>
                  )}
                </>
              )}
            </div>
          </div>
        </Form>
      </div>
      <EndorsementDialog
        mode={endorsementDialog}
        context={endorsementContext}
        error={endorsementError}
        isSubmitting={isEndorsing}
        onCancel={closeEndorsementDialog}
        onConfirm={updateEndorsementStatus}
        onComplete={completeEndorsement}
      />
    </main>
  );
}

export default ResearchApplicationReviewForm;
