import React, { useState, useEffect, useRef } from "react";
import { useDraggable } from "@/hooks/useDraggable";
import { cn } from "@/lib/utils";
import type { Address } from "@shared/api";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

// Fix Leaflet default marker icon issue
import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";

import type { AddressFormData } from "./useCheckoutOrder";

// @ts-ignore
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});

// UAE center coordinates
const UAE_CENTER: [number, number] = [25.2048, 55.2708]; // Dubai

function MapPicker({
  latitude,
  longitude,
  onLocationSelect
}: {
  latitude?: number;
  longitude?: number;
  onLocationSelect: (lat: number, lng: number, address?: string) => void;
}) {
  const mapRef = useRef<HTMLDivElement>(null);
  const leafletMapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const [isMapReady, setIsMapReady] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);

  // Reverse geocode using Nominatim (free)
  const reverseGeocode = async (lat: number, lng: number): Promise<string | undefined> => {
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`,
        { headers: { "Accept-Language": "en" } }
      );
      const data = await response.json();
      return data.display_name;
    } catch {
      return undefined;
    }
  };

  // Auto-locate user's position
  const autoLocate = async () => {
    if (!navigator.geolocation) {
      setLocationError("Geolocation is not supported by your browser");
      return;
    }

    setIsLocating(true);
    setLocationError(null);

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude: lat, longitude: lng } = position.coords;

        if (leafletMapRef.current) {
          if (markerRef.current) {
            markerRef.current.setLatLng([lat, lng]);
          } else {
            markerRef.current = L.marker([lat, lng], { draggable: true })
              .addTo(leafletMapRef.current);

            markerRef.current.on("dragend", async () => {
              const pos = markerRef.current?.getLatLng();
              if (pos) {
                const address = await reverseGeocode(pos.lat, pos.lng);
                onLocationSelect(pos.lat, pos.lng, address);
              }
            });
          }
          leafletMapRef.current.setView([lat, lng], 16);
        }

        const address = await reverseGeocode(lat, lng);
        onLocationSelect(lat, lng, address);
        setIsLocating(false);
      },
      (error) => {
        setIsLocating(false);
        if (error.code === error.PERMISSION_DENIED) {
          setLocationError("Location access denied. Please enable location permissions.");
        } else if (error.code === error.POSITION_UNAVAILABLE) {
          setLocationError("Location unavailable. Please try again.");
        } else {
          setLocationError("Unable to get location. You can click on the map to set it manually.");
        }
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  // Initialize map and auto-locate
  useEffect(() => {
    if (!mapRef.current || leafletMapRef.current) return;

    const initialCenter: [number, number] = latitude && longitude
      ? [latitude, longitude]
      : UAE_CENTER;
    const initialZoom = latitude && longitude ? 16 : 12;

    leafletMapRef.current = L.map(mapRef.current).setView(initialCenter, initialZoom);

    // Add OpenStreetMap tiles (FREE)
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19,
    }).addTo(leafletMapRef.current);

    // Add marker if coordinates exist
    if (latitude && longitude) {
      markerRef.current = L.marker([latitude, longitude], { draggable: true })
        .addTo(leafletMapRef.current);

      markerRef.current.on("dragend", async () => {
        const pos = markerRef.current?.getLatLng();
        if (pos) {
          const address = await reverseGeocode(pos.lat, pos.lng);
          onLocationSelect(pos.lat, pos.lng, address);
        }
      });
    }

    // Handle map clicks
    leafletMapRef.current.on("click", async (e: L.LeafletMouseEvent) => {
      const { lat, lng } = e.latlng;

      if (markerRef.current) {
        markerRef.current.setLatLng([lat, lng]);
      } else {
        markerRef.current = L.marker([lat, lng], { draggable: true })
          .addTo(leafletMapRef.current!);

        markerRef.current.on("dragend", async () => {
          const pos = markerRef.current?.getLatLng();
          if (pos) {
            const address = await reverseGeocode(pos.lat, pos.lng);
            onLocationSelect(pos.lat, pos.lng, address);
          }
        });
      }

      const address = await reverseGeocode(lat, lng);
      onLocationSelect(lat, lng, address);
    });

    setIsMapReady(true);

    // Auto-locate if no coordinates provided
    if (!latitude || !longitude) {
      setTimeout(() => autoLocate(), 500);
    }

    return () => {
      if (leafletMapRef.current) {
        leafletMapRef.current.remove();
        leafletMapRef.current = null;
      }
    };
  }, []);

  // Update marker when coordinates change externally
  useEffect(() => {
    if (!leafletMapRef.current || !isMapReady) return;

    if (latitude && longitude) {
      if (markerRef.current) {
        markerRef.current.setLatLng([latitude, longitude]);
      } else {
        markerRef.current = L.marker([latitude, longitude], { draggable: true })
          .addTo(leafletMapRef.current);
      }
      leafletMapRef.current.setView([latitude, longitude], 16);
    }
  }, [latitude, longitude, isMapReady]);

  return (
    <div className="space-y-3">
      {/* Location Status */}
      {isLocating && (
        <div className="flex items-center gap-2 p-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg">
          <div className="animate-spin rounded-full h-4 w-4 border-2 border-blue-500 border-t-transparent"></div>
          <span className="text-sm text-blue-700 dark:text-blue-400">Detecting your location...</span>
        </div>
      )}

      {locationError && (
        <div className="p-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg">
          <p className="text-sm text-amber-700 dark:text-amber-400">{locationError}</p>
          <button
            type="button"
            onClick={autoLocate}
            className="mt-2 text-sm text-primary font-medium hover:underline"
          >
            Try again
          </button>
        </div>
      )}

      {/* Relocate Button */}
      {!isLocating && !locationError && (
        <button
          type="button"
          onClick={autoLocate}
          className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-primary/10 text-primary rounded-lg text-sm font-medium hover:bg-primary/20 transition-colors"
        >
          <span>📍</span>
          <span>Use my current location</span>
        </button>
      )}

      {/* Map Container */}
      <div
        ref={mapRef}
        className="w-full h-64 rounded-lg border border-input overflow-hidden"
        style={{ zIndex: 0, isolation: 'isolate' }}
      />

      <p className="text-xs text-muted-foreground text-center">
        Your location is detected automatically. Click on the map or drag the marker to adjust.
      </p>
    </div>
  );
}

// Static Map Preview for saved addresses (using OpenStreetMap)
function AddressMapPreview({ latitude, longitude }: { latitude?: number; longitude?: number }) {
  const mapRef = useRef<HTMLDivElement>(null);
  const leafletMapRef = useRef<L.Map | null>(null);

  useEffect(() => {
    if (!mapRef.current || !latitude || !longitude) return;
    if (leafletMapRef.current) return; // Already initialized

    leafletMapRef.current = L.map(mapRef.current, {
      zoomControl: false,
      dragging: false,
      scrollWheelZoom: false,
      doubleClickZoom: false,
      attributionControl: false,
    }).setView([latitude, longitude], 15);

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
    }).addTo(leafletMapRef.current);

    L.marker([latitude, longitude]).addTo(leafletMapRef.current);

    return () => {
      if (leafletMapRef.current) {
        leafletMapRef.current.remove();
        leafletMapRef.current = null;
      }
    };
  }, [latitude, longitude]);

  if (!latitude || !longitude) {
    return null;
  }

  return (
    <div className="mt-2 rounded-lg overflow-hidden border border-border relative" style={{ zIndex: 0, isolation: 'isolate' }}>
      <div ref={mapRef} className="w-full h-20" />
    </div>
  );
}

// Interactive map for viewing a specific address location
function AddressLocationViewer({
  address,
  onClose
}: {
  address: Address;
  onClose: () => void;
}) {
  const mapRef = useRef<HTMLDivElement>(null);
  const leafletMapRef = useRef<L.Map | null>(null);
  const [formattedAddress, setFormattedAddress] = useState<string>("");

  useEffect(() => {
    if (!mapRef.current || !address.latitude || !address.longitude) return;
    if (leafletMapRef.current) return; // Already initialized

    leafletMapRef.current = L.map(mapRef.current).setView(
      [address.latitude, address.longitude],
      16
    );

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19,
    }).addTo(leafletMapRef.current);

    L.marker([address.latitude, address.longitude])
      .bindPopup(address.label)
      .addTo(leafletMapRef.current);

    // Reverse geocode to get formatted address using Nominatim
    fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${address.latitude}&lon=${address.longitude}&zoom=18&addressdetails=1`,
      { headers: { "Accept-Language": "en" } }
    )
      .then(res => res.json())
      .then(data => {
        if (data.display_name) {
          setFormattedAddress(data.display_name);
        }
      })
      .catch(() => { });

    return () => {
      if (leafletMapRef.current) {
        leafletMapRef.current.remove();
        leafletMapRef.current = null;
      }
    };
  }, [address]);

  const { dragHandleProps, dialogStyle } = useDraggable();

  if (!address.latitude || !address.longitude) {
    return (
      <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[9999] p-4">
        <div className="bg-background rounded-2xl shadow-xl max-w-lg w-full p-6">
          <div className="text-center">
            <p className="text-muted-foreground">No location data available for this address.</p>
            <button
              onClick={onClose}
              className="mt-4 px-6 py-2 bg-primary text-primary-foreground rounded-lg font-medium"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[9999] p-4">
      <div className="bg-background rounded-2xl shadow-xl max-w-2xl w-full overflow-hidden" style={dialogStyle}>
        <div className="p-4 border-b border-border flex items-center justify-between" {...dragHandleProps}>
          <div>
            <h3 className="font-bold text-foreground text-lg">{address.label}</h3>
            <p className="text-sm text-muted-foreground">{address.fullName}</p>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-muted-foreground hover:text-foreground hover:bg-muted rounded-lg transition-colors"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Map */}
        <div ref={mapRef} className="w-full h-80" />

        {/* Address Details */}
        <div className="p-4 bg-muted/30 space-y-2">
          <div className="flex items-start gap-2">
            <span className="text-lg">📍</span>
            <div>
              <p className="font-medium text-foreground">
                {address.building}, {address.street}
                {address.floor && `, Floor ${address.floor}`}
                {address.apartment && `, Apt ${address.apartment}`}
              </p>
              <p className="text-sm text-muted-foreground">
                {address.area}, {address.emirate}
              </p>
              {formattedAddress && (
                <p className="text-xs text-muted-foreground mt-1 italic">
                  Google Maps: {formattedAddress}
                </p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <span>📞</span>
            <span>{address.mobile}</span>
          </div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span>🌐</span>
            <span>Lat: {address.latitude.toFixed(6)}, Lng: {address.longitude.toFixed(6)}</span>
          </div>
        </div>

        {/* Actions */}
        <div className="p-4 border-t border-border flex gap-3">
          <a
            href={`https://www.google.com/maps/dir/?api=1&destination=${address.latitude},${address.longitude}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg font-medium text-center hover:bg-blue-700 transition-colors"
          >
            🗺️ Open in Google Maps
          </a>
          <button
            onClick={onClose}
            className="px-6 py-2 border border-border text-foreground rounded-lg font-medium hover:bg-muted transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

export interface AddressStepProps {
  isRTL: boolean;
  t: (key: string) => string;
  addresses: Address[];
  selectedAddressId: string | null;
  setSelectedAddressId: React.Dispatch<React.SetStateAction<string | null>>;
  isLoadingAddresses: boolean;
  handleOpenAddModal: () => void;
  handleOpenEditModal: (address: Address) => void;
  handleDeleteAddress: (addressId: string) => void;
  setViewingAddress: (address: Address | null) => void;
  showAddressModal: boolean;
  viewingAddress: Address | null;
  editingAddress: Address | null;
  addressForm: AddressFormData;
  setAddressForm: React.Dispatch<React.SetStateAction<AddressFormData>>;
  handleCloseModal: () => void;
  handleSaveAddress: () => void;
  handleLocationSelect: (lat: number, lng: number, formattedAddress?: string) => void;
  isSavingAddress: boolean;
}

export function AddressStep({
  isRTL,
  t,
  addresses,
  selectedAddressId,
  setSelectedAddressId,
  isLoadingAddresses,
  handleOpenAddModal,
  handleOpenEditModal,
  handleDeleteAddress,
  setViewingAddress,
  showAddressModal,
  viewingAddress,
  editingAddress,
  addressForm,
  setAddressForm,
  handleCloseModal,
  handleSaveAddress,
  handleLocationSelect,
  isSavingAddress,
}: AddressStepProps) {
  return (
    <>
                  <div className="card-premium p-4 sm:p-6">
                    <div className="flex items-center justify-between mb-3 sm:mb-4">
                      <h2 className="text-lg sm:text-2xl font-bold text-foreground">
                        {t("checkout.deliveryAddress")}
                      </h2>
                      <button
                        onClick={handleOpenAddModal}
                        className="text-primary hover:text-primary/80 text-xs sm:text-sm font-semibold flex items-center gap-1"
                      >
                        <svg className="w-3 h-3 sm:w-4 sm:h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                        </svg>
                        <span className="hidden xs:inline">{t("checkout.addNewAddress")}</span>
                        <span className="xs:hidden">{isRTL ? 'إضافة' : 'Add'}</span>
                      </button>
                    </div>
      
                    {isLoadingAddresses ? (
                      <div className="text-center py-6 sm:py-8">
                        <div className="animate-spin rounded-full h-6 w-6 sm:h-8 sm:w-8 border-b-2 border-primary mx-auto"></div>
                        <p className="text-muted-foreground mt-2 text-sm">{isRTL ? 'جاري تحميل العناوين...' : 'Loading addresses...'}</p>
                      </div>
                    ) : addresses.length === 0 ? (
                      <div className="text-center py-6 sm:py-8 border-2 border-dashed border-border rounded-lg">
                        <div className="text-3xl sm:text-4xl mb-2">📍</div>
                        <p className="text-sm sm:text-base text-muted-foreground mb-3 sm:mb-4">{t("checkout.noAddresses")}</p>
                        <button
                          onClick={handleOpenAddModal}
                          className="btn-primary px-4 sm:px-6 py-2 text-sm"
                        >
                          {t("checkout.addFirstAddress")}
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-2 sm:space-y-3">
                        {addresses.map((address) => (
                          <div
                            key={address.id}
                            onClick={() => setSelectedAddressId(address.id)}
                            className={`p-3 sm:p-4 border-2 rounded-lg cursor-pointer transition-all ${selectedAddressId === address.id
                              ? "border-primary bg-primary/5"
                              : "border-border hover:border-primary/50"
                              }`}
                          >
                            <div className="flex items-start gap-2 sm:gap-3">
                              <div
                                className={`w-4 h-4 sm:w-5 sm:h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 mt-0.5 sm:mt-1 ${selectedAddressId === address.id
                                  ? "border-primary bg-primary"
                                  : "border-border"
                                  }`}
                              >
                                {selectedAddressId === address.id && (
                                  <svg className="w-2 h-2 sm:w-3 sm:h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                                    <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                  </svg>
                                )}
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-1 sm:gap-2 mb-1 flex-wrap">
                                  <span className="font-semibold text-foreground text-sm sm:text-base">{address.label}</span>
                                  {address.isDefault && (
                                    <span className="px-1.5 sm:px-2 py-0.5 bg-primary/10 text-primary text-[10px] sm:text-xs rounded-full font-medium">
                                      {isRTL ? 'افتراضي' : 'Default'}
                                    </span>
                                  )}
                                  {address.latitude && address.longitude && (
                                    <span className="px-1.5 sm:px-2 py-0.5 bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 text-[10px] sm:text-xs rounded-full font-medium flex items-center gap-0.5 sm:gap-1">
                                      📍 <span className="hidden xs:inline">Located</span>
                                    </span>
                                  )}
                                </div>
                                <p className="text-xs sm:text-sm text-foreground">{address.fullName}</p>
                                <p className="text-xs sm:text-sm text-muted-foreground line-clamp-1 sm:line-clamp-none">
                                  {address.building}, {address.street}
                                  {address.floor && `, ${isRTL ? 'الطابق' : 'Floor'} ${address.floor}`}
                                  {address.apartment && `, ${isRTL ? 'شقة' : 'Apt'} ${address.apartment}`}
                                </p>
                                <p className="text-xs sm:text-sm text-muted-foreground">
                                  {address.area}, {address.emirate}
                                </p>
                                <p className="text-xs sm:text-sm text-muted-foreground">{address.mobile}</p>
      
                                {/* Mini Map Preview - hidden on mobile */}
                                <div className="hidden sm:block">
                                  <AddressMapPreview latitude={address.latitude} longitude={address.longitude} />
                                </div>
                              </div>
                              <div className="flex flex-col items-center gap-0.5 sm:gap-1">
                                {/* View on Map button */}
                                {address.latitude && address.longitude && (
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setViewingAddress(address);
                                    }}
                                    className="p-1.5 sm:p-2 text-blue-600 hover:text-blue-700 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-lg transition-colors"
                                    title="View on Map"
                                  >
                                    <svg className="w-3.5 h-3.5 sm:w-4 sm:h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
                                    </svg>
                                  </button>
                                )}
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleOpenEditModal(address);
                                  }}
                                  className="p-1.5 sm:p-2 text-muted-foreground hover:text-primary hover:bg-primary/10 rounded-lg transition-colors"
                                  title="Edit"
                                >
                                  <svg className="w-3.5 h-3.5 sm:w-4 sm:h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                  </svg>
                                </button>
                                {addresses.length > 1 && (
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleDeleteAddress(address.id);
                                    }}
                                    className="p-1.5 sm:p-2 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-lg transition-colors"
                                    title="Delete"
                                  >
                                    <svg className="w-3.5 h-3.5 sm:w-4 sm:h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                    </svg>
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

      {/* Add/Edit Address Modal */}
      {showAddressModal && (
        <AddressFormModal
          isRTL={isRTL}
          editingAddress={editingAddress}
          addressForm={addressForm}
          setAddressForm={setAddressForm}
          handleCloseModal={handleCloseModal}
          handleSaveAddress={handleSaveAddress}
          handleLocationSelect={handleLocationSelect}
          isSavingAddress={isSavingAddress}
          addresses={addresses}
          t={t}
        />
      )}

      {/* View Location Modal */}
      {viewingAddress && (
        <AddressLocationViewer
          address={viewingAddress}
          onClose={() => setViewingAddress(null)}
        />
      )}
    </>
  );
}

// Extracted Address Form Modal component with draggable support
function AddressFormModal({
  isRTL,
  editingAddress,
  addressForm,
  setAddressForm,
  handleCloseModal,
  handleSaveAddress,
  handleLocationSelect,
  isSavingAddress,
  addresses,
  t,
}: {
  isRTL: boolean;
  editingAddress: Address | null;
  addressForm: AddressFormData;
  setAddressForm: React.Dispatch<React.SetStateAction<AddressFormData>>;
  handleCloseModal: () => void;
  handleSaveAddress: () => void;
  handleLocationSelect: (lat: number, lng: number, formattedAddress?: string) => void;
  isSavingAddress: boolean;
  addresses: Address[];
  t: (key: string) => string;
}) {
  const { dragHandleProps, dialogStyle } = useDraggable();

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[9999] p-4">
      <div className="bg-background rounded-2xl shadow-xl max-w-lg w-full max-h-[90vh] overflow-y-auto" dir={isRTL ? 'rtl' : 'ltr'} style={dialogStyle}>
        <div className="p-6 border-b border-border" {...dragHandleProps}>
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-foreground">
              {editingAddress ? t("checkout.editAddress") : t("checkout.addNewAddress")}
            </h2>
            <button
              onClick={handleCloseModal}
              className="p-2 text-muted-foreground hover:text-foreground hover:bg-muted rounded-lg transition-colors"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        <div className="p-6 space-y-4">
          {/* Address Label */}
          <div>
            <label className="block text-sm font-medium text-foreground mb-2">
              {t("checkout.addressLabel")} *
            </label>
            <div className="flex gap-2">
              {[
                { key: "Home", label: isRTL ? 'المنزل' : 'Home' },
                { key: "Office", label: isRTL ? 'العمل' : 'Work' },
                { key: "Other", label: t("checkout.other") }
              ].map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setAddressForm({ ...addressForm, label: item.key })}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${addressForm.label === item.key
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-foreground hover:bg-muted/80"
                    }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {/* Full Name */}
          <div>
            <label className="block text-sm font-semibold text-foreground mb-2">
              {t("checkout.recipientName")}<span className="text-destructive">*</span>
            </label>
            <input
              type="text"
              value={addressForm.fullName}
              onChange={(e) => setAddressForm({ ...addressForm, fullName: e.target.value })}
              className="w-full px-4 py-2 rounded-lg border-2 border-input bg-white focus:border-primary text-foreground placeholder-muted-foreground focus:outline-none"
              placeholder={isRTL ? "الاسم الكامل" : "John Doe"}
            />
          </div>

          {/* Mobile Number */}
          <div>
            <label className="block text-sm font-semibold text-foreground mb-2">
              {t("checkout.recipientPhone")}<span className="text-destructive">*</span>
            </label>
            <input
              type="tel"
              value={addressForm.mobile}
              onChange={(e) => setAddressForm({ ...addressForm, mobile: e.target.value })}
              className="w-full px-4 py-2 rounded-lg border-2 border-input bg-white focus:border-primary text-foreground placeholder-muted-foreground focus:outline-none"
              placeholder="+971 50 123 4567"
            />
          </div>

          {/* Map Location Picker */}
          <div>
            <label className="block text-sm font-semibold text-foreground mb-2">
              {isRTL ? 'اختر الموقع' : 'Select Location'}
              {addressForm.latitude && addressForm.longitude && (
                <span className={cn("text-green-600 font-normal", isRTL ? "mr-2" : "ml-2")}>✓ {isRTL ? 'تم التحديد' : 'Located'}</span>
              )}
            </label>
            <MapPicker
              latitude={addressForm.latitude}
              longitude={addressForm.longitude}
              onLocationSelect={handleLocationSelect}
            />
          </div>

          {/* Emirate */}
          <div>
            <label className="block text-sm font-semibold text-foreground mb-2">
              {t("checkout.emirate")}<span className="text-destructive">*</span>
            </label>
            <select
              value={addressForm.emirate}
              onChange={(e) => setAddressForm({ ...addressForm, emirate: e.target.value })}
              className="w-full px-4 py-2 rounded-lg border-2 border-input bg-white focus:border-primary text-foreground focus:outline-none"
            >
              <option value="">{isRTL ? 'اختر الإمارة' : 'Select Emirate'}</option>
              <option value="Dubai">{t("checkout.dubai")}</option>
              <option value="Abu Dhabi">{t("checkout.abuDhabi")}</option>
              <option value="Sharjah">{t("checkout.sharjah")}</option>
              <option value="Ajman">{t("checkout.ajman")}</option>
              <option value="Ras Al Khaimah">{t("checkout.rasAlKhaimah")}</option>
              <option value="Fujairah">{t("checkout.fujairah")}</option>
              <option value="Umm Al Quwain">{t("checkout.ummAlQuwain")}</option>
            </select>
          </div>

          {/* Area / Neighborhood */}
          <div>
            <label className="block text-sm font-semibold text-foreground mb-2">
              {t("checkout.area")}<span className="text-destructive">*</span>
            </label>
            <input
              type="text"
              value={addressForm.area}
              onChange={(e) => setAddressForm({ ...addressForm, area: e.target.value })}
              className="w-full px-4 py-2 rounded-lg border-2 border-input bg-white focus:border-primary text-foreground placeholder-muted-foreground focus:outline-none"
              placeholder={isRTL ? "مثال: البرشاء، جميرا، داون تاون" : "e.g., Al Barsha, Jumeirah, Downtown"}
            />
          </div>

          {/* Street */}
          <div>
            <label className="block text-sm font-semibold text-foreground mb-2">
              {t("checkout.street")}<span className="text-destructive">*</span>
            </label>
            <input
              type="text"
              value={addressForm.street}
              onChange={(e) => setAddressForm({ ...addressForm, street: e.target.value })}
              className="w-full px-4 py-2 rounded-lg border-2 border-input bg-white focus:border-primary text-foreground placeholder-muted-foreground focus:outline-none"
              placeholder={isRTL ? "اسم الشارع" : "Street name"}
            />
          </div>

          {/* Building Name / Number */}
          <div>
            <label className="block text-sm font-semibold text-foreground mb-2">
              {t("checkout.building")}<span className="text-destructive">*</span>
            </label>
            <input
              type="text"
              value={addressForm.building}
              onChange={(e) => setAddressForm({ ...addressForm, building: e.target.value })}
              className="w-full px-4 py-2 rounded-lg border-2 border-input bg-white focus:border-primary text-foreground placeholder-muted-foreground focus:outline-none"
              placeholder={isRTL ? "اسم أو رقم المبنى" : "Building name or number"}
            />
          </div>

          {/* Floor and Apartment */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-foreground mb-2">
                {t("checkout.floor")}
              </label>
              <input
                type="text"
                value={addressForm.floor}
                onChange={(e) => setAddressForm({ ...addressForm, floor: e.target.value })}
                className="w-full px-4 py-2 rounded-lg border-2 border-input bg-white focus:border-primary text-foreground placeholder-muted-foreground focus:outline-none"
                placeholder={t("checkout.optional")}
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-foreground mb-2">
                {t("checkout.apartment")}
              </label>
              <input
                type="text"
                value={addressForm.apartment}
                onChange={(e) => setAddressForm({ ...addressForm, apartment: e.target.value })}
                className="w-full px-4 py-2 rounded-lg border-2 border-input bg-white focus:border-primary text-foreground placeholder-muted-foreground focus:outline-none"
                placeholder={t("checkout.optional")}
              />
            </div>
          </div>

          {/* Set as Default */}
          <div className="flex items-center gap-3">
            <input
              type="checkbox"
              id="isDefault"
              checked={addressForm.isDefault}
              onChange={(e) => setAddressForm({ ...addressForm, isDefault: e.target.checked })}
              className="w-5 h-5 text-primary border-input rounded focus:ring-primary"
            />
            <label htmlFor="isDefault" className="text-sm font-medium text-foreground">
              {isRTL ? 'تعيين كعنوان افتراضي' : 'Set as default address'}
            </label>
          </div>

          {/* Location Confirmation */}
          {addressForm.latitude && addressForm.longitude && (
            <div className="p-3 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg">
              <div className="flex items-center gap-2 text-green-700 dark:text-green-400">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
                <span className="text-sm font-medium">{isRTL ? 'تم تأكيد الموقع' : 'Location confirmed'}</span>
              </div>
              <p className="text-xs text-green-600 dark:text-green-500 mt-1">
                {isRTL ? 'خط العرض' : 'Lat'}: {addressForm.latitude.toFixed(6)}, {isRTL ? 'خط الطول' : 'Lng'}: {addressForm.longitude.toFixed(6)}
              </p>
            </div>
          )}

          {/* Buttons */}
          <div className="flex gap-4 pt-4 border-t border-border">
            <button
              type="button"
              onClick={handleCloseModal}
              className="flex-1 px-4 py-3 border border-border text-foreground rounded-lg font-medium hover:bg-muted transition-colors"
            >
              {t("common.cancel")}
            </button>
            <button
              type="button"
              onClick={handleSaveAddress}
              disabled={isSavingAddress}
              className="flex-1 px-4 py-3 bg-primary text-primary-foreground rounded-lg font-medium hover:bg-primary/90 transition-colors disabled:opacity-50"
            >
              {isSavingAddress ? (isRTL ? 'جاري الحفظ...' : 'Saving...') : editingAddress ? t("checkout.updateAddress") : t("checkout.saveAddress")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
