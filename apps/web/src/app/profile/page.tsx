import type { Metadata } from "next";
import { AppFrame } from "@/components/app-frame";
import { ProfileView } from "@/components/profile/profile-view";

export const metadata: Metadata = {
  title: "Your profile · nestly",
};

export default function ProfilePage(): JSX.Element {
  return (
    <AppFrame active="profile" wide>
      <ProfileView />
    </AppFrame>
  );
}
