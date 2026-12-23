import java.util.Scanner;

public class SoLonHon {
    public static void main(String[] args) {
        Scanner scanner = new Scanner(System.in);

        System.out.print("Nhap so nguyen a: ");
        int a = scanner.nextInt();

        System.out.print("Nhap so nguyen b: ");
        int b = scanner.nextInt();

        if (a > b) {
            System.out.println("So lon hon la: " + a);
        } else if (b > a) {
            System.out.println("So lon hon la: " + b);
        } else {
            System.out.println("Hai so bang nhau: " + a);
        }

        scanner.close();
    }
}
