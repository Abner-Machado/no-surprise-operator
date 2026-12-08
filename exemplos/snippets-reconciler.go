// Pacote de exemplo: esqueleto de reconciliador idempotente para leitura.
// Os tipos WebApp são a forma mínima do recurso usado nos exemplos YAML.
package exemplo

import (
	"context"
	"encoding/json"
	"fmt"

	corev1 "k8s.io/api/core/v1"
	apierrors "k8s.io/apimachinery/pkg/api/errors"
	"k8s.io/apimachinery/pkg/api/meta"
	metav1 "k8s.io/apimachinery/pkg/apis/meta/v1"
	"k8s.io/apimachinery/pkg/runtime"
	"k8s.io/apimachinery/pkg/types"
	"k8s.io/client-go/tools/record"
	ctrl "sigs.k8s.io/controller-runtime"
	"sigs.k8s.io/controller-runtime/pkg/builder"
	"sigs.k8s.io/controller-runtime/pkg/client"
	"sigs.k8s.io/controller-runtime/pkg/controller/controllerutil"
	"sigs.k8s.io/controller-runtime/pkg/predicate"
)

const finalizerWebApp = "example.com/cleanup"

type WebAppSpec struct {
	Replicas int    `json:"replicas"`
	Image    string `json:"image"`
}

type WebAppStatus struct {
	ReadyReplicas int              `json:"readyReplicas,omitempty"`
	Conditions    []metav1.Condition `json:"conditions,omitempty"`
}

type WebApp struct {
	metav1.TypeMeta   `json:",inline"`
	metav1.ObjectMeta `json:"metadata,omitempty"`
	Spec              WebAppSpec   `json:"spec"`
	Status            WebAppStatus `json:"status,omitempty"`
}

type WebAppReconciler struct {
	Client   client.Client
	Scheme   *runtime.Scheme
	Recorder record.EventRecorder
}

// Reconcile lê o estado atual, monta o desejado e aplica só a diferença.
func (r *WebAppReconciler) Reconcile(ctx context.Context, req ctrl.Request) (ctrl.Result, error) {
	log := ctrl.Log.WithValues("namespace", req.Namespace, "name", req.Name)

	var obj WebApp
	if err := r.Get(ctx, req.NamespacedName, &obj); err != nil {
		if apierrors.IsNotFound(err) {
			return ctrl.Result{}, nil
		}
		return ctrl.Result{}, err
	}
	log = log.WithValues("generation", obj.GetGeneration())

	pronto := false
	defer func() {
		estadoReady := metav1.ConditionFalse
		razaoReady := "Reconciling"
		estadoDeg := metav1.ConditionTrue
		razaoDeg := "ReconcileFailed"
		if pronto {
			estadoReady = metav1.ConditionTrue
			razaoReady = "Reconciled"
			estadoDeg = metav1.ConditionFalse
			razaoDeg = "AsExpected"
		}
		mudouReady := meta.SetStatusCondition(&obj.Status.Conditions, metav1.Condition{
			Type: "Ready", Status: estadoReady, Reason: razaoReady,
			ObservedGeneration: obj.Generation,
		})
		mudouDeg := meta.SetStatusCondition(&obj.Status.Conditions, metav1.Condition{
			Type: "Degraded", Status: estadoDeg, Reason: razaoDeg,
			ObservedGeneration: obj.Generation,
		})
		if mudouReady || mudouDeg {
			_ = r.Status().Update(ctx, &obj)
		}
	}()

	if obj.DeletionTimestamp.IsZero() {
		if !controllerutil.ContainsFinalizer(&obj, finalizerWebApp) {
			controllerutil.AddFinalizer(&obj, finalizerWebApp)
			if err := r.Update(ctx, &obj); err != nil {
				return ctrl.Result{}, err
			}
		}
	} else {
		if controllerutil.ContainsFinalizer(&obj, finalizerWebApp) {
			if err := apagarExterno(ctx, &obj); err != nil {
				return ctrl.Result{}, err
			}
			controllerutil.RemoveFinalizer(&obj, finalizerWebApp)
			if err := r.Update(ctx, &obj); err != nil {
				return ctrl.Result{}, err
			}
		}
		return ctrl.Result{}, nil
	}
	log.Info("reconcile iniciado")

	desejado := &corev1.ConfigMap{
		ObjectMeta: metav1.ObjectMeta{
			Name:      obj.Name + "-config",
			Namespace: obj.Namespace,
		},
		Data: map[string]string{
			"replicas": fmt.Sprint(obj.Spec.Replicas),
			"image":    obj.Spec.Image,
		},
	}
	if err := controllerutil.SetControllerReference(&obj, desejado, r.Scheme); err != nil {
		return ctrl.Result{}, err
	}

	dados, err := json.Marshal(desejado)
	if err != nil {
		return ctrl.Result{}, err
	}
	err = r.Patch(ctx, desejado, client.RawPatch(types.ApplyPatchType, dados),
		client.ForceOwnership, client.FieldOwner("webapp-controller"))
	if err != nil {
		r.Recorder.Eventf(&obj, corev1.EventTypeWarning, "ApplyFailed",
			"falha ao aplicar a configuração: %v", err)
		return ctrl.Result{}, err
	}

	pronto = true
	return ctrl.Result{}, nil
}

// apagarExterno remove o recurso fora do cluster criado para este WebApp.
// Resposta "não encontrado" do provedor deve ser tratada como sucesso
// pelo chamador, para o finalizer sair mesmo nesse caso.
func apagarExterno(_ context.Context, _ *WebApp) error {
	return nil
}

func (r *WebAppReconciler) SetupWithManager(mgr ctrl.Manager) error {
	return ctrl.NewControllerManagedBy(mgr).
		For(&WebApp{}).
		Owns(&corev1.ConfigMap{},
			builder.WithPredicates(predicate.GenerationChangedPredicate{})).
		Complete(r)
}
